"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Unplug } from "lucide-react";
import { sendJson } from "@/components/client-api";
import { Button } from "@/components/ui/button";

export function ConnectionControl({ connected }: { connected: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    setPending(true);
    setError("");
    try {
      await sendJson("/api/instagram/account", "PATCH", { connected: !connected });
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update the connection.");
    } finally {
      setPending(false);
    }
  }
  return <div className="form-stack">
    <Button variant={connected ? "outline" : "default"} disabled={pending} onClick={toggle}>
      {connected ? <Unplug size={17} /> : <Link2 size={17} />}
      {pending ? "Updating…" : connected ? "Disconnect mock account" : "Connect mock account"}
    </Button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}
