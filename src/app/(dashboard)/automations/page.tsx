import Link from "next/link";
import { ArrowUpRight, Zap } from "lucide-react";
import { NewAutomation } from "@/components/dashboard-widgets";
import { Empty, PageHeading } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { listAutomations } from "@/lib/automation/store";
import { actionLabels, triggerLabels } from "@/lib/automation/validation";

export const metadata = { title: "Automations" };

export default async function Automations() {
  const { workspace, canWrite } = await requireWorkspace();
  const automations = await listAutomations(workspace.id);
  return <><PageHeading title="Automations" description="Manage triggers, keyword rules, and automatic replies.">{canWrite && <NewAutomation />}</PageHeading>
    {automations.length ? <div className="automation-grid">{automations.map((item) => <Card className="automation-card" key={item.id}>
      <div className="flex items-center justify-between gap-3"><span className="tile tile-purple"><Zap size={19} /></span><span className={item.enabled ? "badge badge-green" : "badge badge-neutral"}><span className="status-dot" />{item.enabled ? "Active" : "Disabled"}</span></div>
      <h2><Link href={`/automations/${item.id}`}>{item.name}</Link></h2>
      {item.rule && <><p>{triggerLabels[item.rule.trigger]}</p><div className="keywords">{item.rule.mediaId ? <span className="badge badge-purple">{item.rule.mediaId}</span> : item.rule.keywords.map((word) => <span className="badge badge-purple" key={word}>{word}</span>)}</div></>}
      <div className="automation-footer"><span>{item._count.executions} executions{item.rule ? ` · ${actionLabels[item.rule.action]}` : ""}</span><Link className="table-link" href={`/automations/${item.id}`} aria-label={`Open ${item.name}`}><ArrowUpRight size={17} /></Link></div>
    </Card>)}</div> : <Card><Empty title="No automations yet" detail="Create a rule to reply when a simulated DM or comment matches." href={canWrite ? "/automations/new" : undefined} action="Create automation" /></Card>}
  </>;
}
