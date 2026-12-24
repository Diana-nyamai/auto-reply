import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ActivityChart, ActivityRows, ConnectionCard, Metrics, NewAutomation, OverviewHero } from "@/components/dashboard-widgets";
import { PageHeading } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getActivity, getReport, reportingRange } from "@/lib/db/queries";
import { getMockAccount } from "@/lib/instagram/accounts";

export const metadata = { title: "Overview" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { workspace, canWrite } = await requireWorkspace();
  const { days } = await searchParams;
  const [report, account, events] = await Promise.all([
    getReport(workspace.id, reportingRange(days)), getMockAccount(workspace.id), getActivity(workspace.id, 5),
  ]);
  return <>
    <PageHeading title="Overview" description="Track your automations and recent Instagram activity.">{canWrite && <NewAutomation />}</PageHeading>
    <OverviewHero />
    <Metrics report={report} />
    <div className="overview-grid"><ActivityChart report={report} /><ConnectionCard account={account} /></div>
    <Card><div className="panel-heading"><div><h2>Recent activity</h2><p>Latest Instagram and simulator events</p></div><Button asChild variant="ghost" size="sm"><Link href="/activity">View activity <ArrowRight size={15} /></Link></Button></div><ActivityRows events={events} /></Card>
  </>;
}
