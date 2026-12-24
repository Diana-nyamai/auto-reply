"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, FlaskConical, RefreshCw } from "lucide-react";
import { sendJson } from "@/components/client-api";
import { Field } from "@/components/form-field";
import { Outcome, ReplyDetails } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { simulatorSchema, type Action, type SimulatorInput } from "@/lib/automation/validation";

type Result = {
  duplicate: boolean;
  event: {
    idempotencyKey: string;
    execution: null | { automationName: string; action: Action; publicReply: string | null; status: "SUCCEEDED" | "FAILED" | "BLOCKED"; reply: string | null; reason: string | null };
  };
};

const formSchema = simulatorSchema.extend({ eventId: z.union([simulatorSchema.shape.eventId, z.literal("")]) });

export function SimulatorForm({ connected, canWrite }: { connected: boolean; canWrite: boolean }) {
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const form = useForm<SimulatorInput>({
    resolver: zodResolver(formSchema),
    defaultValues: { eventId: "", username: "demo.creator", kind: "COMMENT", text: "Can you send the guide?", mediaId: "", ageHours: 0, forceFailure: false },
  });
  const kind = useWatch({ control: form.control, name: "kind" });
  const { register, formState: { errors, isSubmitting } } = form;
  const submit = form.handleSubmit(async (input) => {
    setError("");
    setResult(null);
    try {
      const eventId = input.eventId || crypto.randomUUID();
      form.setValue("eventId", eventId);
      setResult(await sendJson<Result>("/api/instagram/simulate", "POST", { ...input, eventId }));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The simulation failed.");
    }
  });

  return <div className="simulator-grid">
    <Card className="form-panel"><form className="form-stack" onSubmit={submit}>
      <Field label="Event type" error={errors.kind?.message}><select className="field" {...register("kind")}><option value="COMMENT">Incoming comment</option><option value="DM">Incoming DM</option></select></Field>
      <Field label="Instagram username" error={errors.username?.message}><Input {...register("username")} maxLength={30} /></Field>
      <Field label={kind === "DM" ? "Message" : "Comment"} error={errors.text?.message}><textarea className="field textarea" rows={3} maxLength={2000} {...register("text")} /></Field>
      {kind === "COMMENT" && <Field label="Post or Reel ID" error={errors.mediaId?.message} help="Supply the ID to test a rule for a specific post or Reel."><Input {...register("mediaId")} maxLength={120} placeholder="e.g. reel-123" /></Field>}
      <div className="form-inline">
        <Field label="Event ID" error={errors.eventId?.message} help="Leave blank to generate an ID. Reusing the same ID and event type returns the original result."><Input {...register("eventId")} maxLength={120} /></Field>
        <Button type="button" variant="outline" size="icon" aria-label="Generate new event ID" onClick={() => form.setValue("eventId", crypto.randomUUID(), { shouldValidate: true })}><RefreshCw size={16} /></Button>
      </div>
      <Field label="Event age in hours" error={errors.ageHours?.message} help="Use an older event to test eligibility windows."><Input type="number" min={0} max={720} {...register("ageHours", { valueAsNumber: true })} /></Field>
      <label className="check-label"><input type="checkbox" {...register("forceFailure")} /> Simulate provider failure</label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!connected && <p className="form-error">Connect the mock account in <Link className="underline" href="/settings">Settings</Link> to run simulations.</p>}
      {!canWrite && <p className="field-help">An owner or admin can run simulations.</p>}
      <div className="form-actions"><Button type="submit" disabled={!connected || !canWrite || isSubmitting}><FlaskConical size={17} />{isSubmitting ? "Running…" : "Run simulation"}</Button></div>
    </form></Card>
    <Card className="simulation-result" aria-live="polite">
      <div className="panel-heading"><div><h2>Simulation result</h2><p>Mock provider</p></div><span className="tile tile-purple"><FlaskConical size={19} /></span></div>
      {result ? <div className="result-body">
        <Outcome status={result.event.execution?.status} />
        <h3>{result.duplicate ? "Duplicate delivery" : result.event.execution?.automationName ?? "No automation matched"}</h3>
        {result.duplicate && <p>The original result was returned. No additional reply was sent.</p>}
        {result.event.execution
          ? <ReplyDetails execution={result.event.execution} />
          : !result.duplicate && <p>Check your enabled automation rules and the event text.</p>}
        <Button variant="outline" size="sm" asChild><Link href="/activity">View activity <ArrowRight size={15} /></Link></Button>
      </div> : <div className="result-body"><p>Run an event to see the automation match and reply outcome.</p></div>}
    </Card>
  </div>;
}
