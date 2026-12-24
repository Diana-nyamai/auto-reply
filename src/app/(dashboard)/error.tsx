"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { reset: () => void }) {
  return <div className="empty-state" role="alert"><h1>Workspace couldn’t load</h1><p>Try again in a moment.</p><Button onClick={reset}>Retry</Button></div>;
}
