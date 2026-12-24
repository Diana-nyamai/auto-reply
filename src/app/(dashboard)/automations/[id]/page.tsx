import { notFound } from "next/navigation";
import { AutomationControls } from "@/components/automation-controls";
import { AutomationForm } from "@/components/automation-form";
import { BackLink, Empty, Outcome, PageHeading, ReplyDetails } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getAutomation } from "@/lib/automation/store";
import { actionLabels, triggerLabels } from "@/lib/automation/validation";
import { getHistory } from "@/lib/db/queries";
import { displayDate } from "@/lib/utils";

export default async function EditAutomation({ params }: { params: Promise<{ id: string }> }) {
  const { workspace, canWrite } = await requireWorkspace();
  const { id } = await params;
  const [automation, history] = await Promise.all([getAutomation(workspace.id, id), getHistory(workspace.id, id)]);
  if (!automation?.rule) notFound();
  const { trigger, action, template, keywords, mediaId, publicReplyTemplate, publicReplyVariants } = automation.rule;
  return <><BackLink href="/automations">Automations</BackLink><PageHeading title={automation.name} description={automation.enabled ? "Automation is active." : "Automation is disabled."}>
    {canWrite && <AutomationControls id={id} enabled={automation.enabled} />}
  </PageHeading>
  {canWrite ? <AutomationForm key={automation.updatedAt.toISOString()} id={id} automation={{ name: automation.name, enabled: automation.enabled, trigger, action, template, keywords, mediaId, publicReplyTemplate, publicReplyVariants }} /> :
    <Card className="form-panel"><h2>{triggerLabels[trigger]}</h2><p>{keywords.join(", ") || mediaId}</p><h3 className="mt-4">{actionLabels[action]}</h3><p>{template}</p>{publicReplyTemplate && <p>{publicReplyTemplate}</p>}{publicReplyVariants.map((text, index) => <p key={index}>{text}</p>)}</Card>}
  <Card><div className="panel-heading"><div><h2>Execution history</h2><p>Latest 50 matched events · UTC</p></div></div>
    {history.length ? <ul className="activity-list">{history.map((entry) => <li key={entry.id} className="activity-row"><div className="event-main"><strong>{entry.webhookEvent.contact?.username ? `@${entry.webhookEvent.contact.username}` : "Incoming event"}</strong><span>{entry.webhookEvent.text}</span><ReplyDetails execution={entry} /></div><div className="event-meta"><Outcome status={entry.status} /><time dateTime={entry.createdAt.toISOString()}>{displayDate(entry.createdAt)}</time></div></li>)}</ul> : <Empty title="No executions yet" detail="Run an event that matches the trigger to see its outcome." href="/simulator" action="Open simulator" />}
  </Card></>;
}
