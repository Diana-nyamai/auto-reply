import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Empty, PageHeading } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getContacts } from "@/lib/db/queries";
import { displayDate } from "@/lib/utils";

export const metadata = { title: "Contacts" };

export default async function Contacts() {
  const { workspace } = await requireWorkspace();
  const contacts = await getContacts(workspace.id);
  return <><PageHeading title="Contacts" description="People from Instagram comments and simulator events." />
    <Card><div className="panel-heading"><div><h2>Instagram contacts</h2><p>Up to 100 contacts, ordered by latest interaction</p></div></div>
      {contacts.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Username</th><th>Incoming events</th><th>Last interaction · UTC</th></tr></thead>
        <tbody>{contacts.map((contact) => <tr key={contact.id}><th scope="row"><Link className="table-link" href={`/contacts/${contact.id}`}>@{contact.username} <ArrowUpRight size={13} /></Link></th><td>{contact._count.events}</td><td>{displayDate(contact.lastInteractionAt)}</td></tr>)}</tbody>
      </table></div> : <Empty title="No contacts yet" detail="New Instagram comments and simulator events add contacts here." href="/simulator" action="Open simulator" />}
    </Card></>;
}
