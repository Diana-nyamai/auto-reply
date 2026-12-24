"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Save } from "lucide-react";
import {
  actionsForTrigger, actionLabels, automationSchema, triggerLabels, triggers, type AutomationInput, type Trigger,
} from "@/lib/automation/validation";
import { sendJson } from "./client-api";
import { Field } from "./form-field";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";

type Fields = Omit<AutomationInput, "keywords" | "mediaId" | "publicReplyVariants"> & { keywords: string; mediaId: string; publicReplyVariants: string };

const defaults: Fields = {
  name: "", enabled: true, trigger: "DM_KEYWORD", keywords: "", mediaId: "", action: "DM_REPLY", template: "", publicReplyTemplate: "", publicReplyVariants: "",
};

export function AutomationForm({ automation, id }: { automation?: AutomationInput; id?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { control, register, setError: setFieldError, setValue, handleSubmit, formState } = useForm<Fields>({
    defaultValues: automation ? { ...automation, keywords: automation.keywords.join(", "), mediaId: automation.mediaId ?? "", publicReplyTemplate: automation.publicReplyTemplate ?? "", publicReplyVariants: automation.publicReplyVariants?.join("\n") ?? "" } : defaults,
  });
  const trigger = useWatch({ control, name: "trigger" });
  const combined = useWatch({ control, name: "action" }) === "PRIVATE_THEN_PUBLIC_REPLY";
  const triggerField = register("trigger", { onChange: (event) => {
    const next = event.target.value as Trigger;
    if (next === "DM_KEYWORD" || trigger === "DM_KEYWORD") setValue("action", actionsForTrigger(next)[0]);
  } });
  const errors = formState.errors;

  const submit = handleSubmit(async (values) => {
    setError("");
    const result = automationSchema.safeParse({
      ...values,
      publicReplyVariants: combined ? values.publicReplyVariants.split(/\r?\n/).map((text) => text.trim()).filter(Boolean) : [],
      keywords: values.trigger === "COMMENT_ON_MEDIA" ? [] : values.keywords.split(",").map((word) => word.trim()).filter(Boolean),
      mediaId: values.trigger === "COMMENT_ON_MEDIA" ? values.mediaId || null : null,
    });
    if (!result.success) {
      for (const issue of result.error.issues) setFieldError(issue.path[0] as keyof Fields, { message: issue.message });
      return;
    }
    try {
      const saved = await sendJson<{ id: string }>(id ? `/api/automations/${id}` : "/api/automations", id ? "PATCH" : "POST", result.data);
      if (id) router.refresh();
      router.push(`/automations/${saved.id}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save the automation.");
    }
  });

  return <Card className="form-panel"><form className="form-stack" onSubmit={submit}>
    <Field label="Automation name" error={errors.name?.message}><Input {...register("name")} maxLength={80} placeholder="e.g. Send the starter guide" /></Field>
    <Field label="Trigger" error={errors.trigger?.message}><select className="field" {...triggerField}>{triggers.map((value) => <option key={value} value={value}>{triggerLabels[value]}</option>)}</select></Field>
    {trigger === "COMMENT_ON_MEDIA"
      ? <Field label="Post or Reel ID" error={errors.mediaId?.message} help="Use the same ID when simulating the comment."><Input {...register("mediaId")} maxLength={120} placeholder="e.g. reel-123" /></Field>
      : <Field label="Keywords" error={errors.keywords?.message} help="Separate keywords or phrases with commas. A match is case-insensitive."><Input {...register("keywords")} placeholder="e.g. guide, starter kit" /></Field>}
    <Field label="Reply action" error={errors.action?.message}><select className="field" {...register("action")}>{actionsForTrigger(trigger).map((value) => <option key={value} value={value}>{actionLabels[value]}</option>)}</select></Field>
    <Field label={combined ? "Private reply template" : "Reply template"} error={errors.template?.message} help="Use {{username}} to insert the contact’s Instagram username."><textarea className="field textarea" {...register("template")} rows={4} maxLength={1000} placeholder="Write a reply…" /></Field>
    {combined && <Field label="Public confirmation" error={errors.publicReplyTemplate?.message} help="Posted under the comment only after the private reply succeeds."><textarea className="field textarea" {...register("publicReplyTemplate")} rows={3} maxLength={1000} placeholder="I sent you a message. Check your DMs!" /></Field>}
    {combined && <Field label="Additional public confirmations (optional)" error={errors.publicReplyVariants?.message} help="Enter one message per line. Auto-Reply randomly picks one of your confirmations."><textarea className="field textarea" {...register("publicReplyVariants")} rows={3} placeholder={"Nice, resources sent!\nSent you the prompt. Check your DMs!"} /></Field>}
    <label className="check-label"><input type="checkbox" {...register("enabled")} /> Automation enabled</label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><Button type="submit" disabled={formState.isSubmitting}><Save size={16} />{formState.isSubmitting ? "Saving…" : id ? "Save changes" : "Create automation"}</Button></div>
  </form></Card>;
}
