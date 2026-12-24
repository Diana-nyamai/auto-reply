import { notFound } from "next/navigation";
import { BackLink, Empty, EventIcon, Outcome, PageHeading } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getContact } from "@/lib/db/queries";
import { displayDate } from "@/lib/utils";

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireWorkspace();
  const contact = await getContact(workspace.id, (await params).id);
  if (!contact) notFound();
  return <><BackLink href="/contacts">Contacts</BackLink><PageHeading title={`@${contact.username}`} description="Simulated conversation activity · UTC" />
    <Card><div className="panel-heading"><h2>Conversation</h2></div>
      {contact.events.length ? <ul className="activity-list">{contact.events.map((event) => <li key={event.id} className="activity-row">
        <EventIcon kind={event.kind} /><div className="event-main"><strong>{event.kind === "DM" ? "Direct message" : "Comment"}</strong><span>{event.text}</span>
          {(event.execution?.reply || event.execution?.reason) && <span className="event-detail">{event.execution.reply ?? event.execution.reason}</span>}
        </div><div className="event-meta"><Outcome status={event.execution?.status} /><time dateTime={event.createdAt.toISOString()}>{displayDate(event.createdAt)}</time></div>
      </li>)}</ul> : <Empty title="No events yet" detail="Incoming events from this contact will appear here." />}
    </Card></>;
}
