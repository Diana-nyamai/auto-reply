import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { ActivityRows } from "@/components/dashboard-widgets";
import { PageHeading } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getActivity } from "@/lib/db/queries";

export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  const { workspace, canWrite } = await requireWorkspace();
  const events = await getActivity(workspace.id);
  return <><PageHeading title="Activity" description="Inspect incoming events, matched automations, and reply outcomes.">
    {canWrite && <Button asChild><Link href="/simulator"><FlaskConical size={17} /> Simulate event</Link></Button>}
  </PageHeading><Card><div className="panel-heading"><div><h2>Incoming events</h2><p>Latest 50 Instagram and simulator events · UTC</p></div></div><ActivityRows events={events} detailed /></Card></>;
}
