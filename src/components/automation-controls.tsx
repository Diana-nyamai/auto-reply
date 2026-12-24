"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Power, Trash2 } from "lucide-react";
import { sendJson } from "./client-api";
import { Button } from "./ui/button";

export function AutomationControls({ id, enabled }: { id: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  async function update(remove = false) {
    setPending(true);
    setError("");
    try {
      await sendJson(`/api/automations/${id}`, remove ? "DELETE" : "PATCH", remove ? undefined : { enabled: !enabled });
      if (remove) router.push("/automations");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update this automation.");
    } finally {
      setPending(false);
      setConfirm(false);
    }
  }
  return <div className="control-group">
    {confirm ? <><span>Delete this automation?</span><Button variant="danger" disabled={pending} onClick={() => update(true)}>Confirm delete</Button><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button></> :
      <><Button variant="outline" disabled={pending} onClick={() => update()}><Power size={16} />{enabled ? "Disable" : "Enable"}</Button><Button variant="outline" onClick={() => setConfirm(true)}><Trash2 size={16} />Delete</Button></>}
    {error && <span className="form-error" role="alert">{error}</span>}
  </div>;
}
