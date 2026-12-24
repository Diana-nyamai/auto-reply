import { ActivityChart, Metrics } from "@/components/dashboard-widgets";
import { Empty, PageHeading } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getReport, reportingRange } from "@/lib/db/queries";

export const metadata = { title: "Analytics" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { workspace } = await requireWorkspace();
  const report = await getReport(workspace.id, reportingRange((await searchParams).days));
  return <>
    <PageHeading title="Analytics" description="Measure execution and reply outcomes from simulated Instagram events." />
    <Metrics report={report} analytics />
    <ActivityChart report={report} />
    <Card>
      <div className="panel-heading"><div><h2>Keyword performance</h2><p>Executions for each matched keyword in the reporting period</p></div></div>
      {report.keywords.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Keyword</th><th>Executions</th><th>Successful</th><th>Failed</th><th>Blocked</th></tr></thead>
        <tbody>{report.keywords.map(([keyword, count]) => <tr key={keyword}><th scope="row">{keyword}</th><td>{count.succeeded + count.failed + count.blocked}</td><td>{count.succeeded}</td><td>{count.failed}</td><td>{count.blocked}</td></tr>)}</tbody>
      </table></div> : <Empty title="No keyword matches yet" detail="Match an incoming event to a keyword to see its performance." href="/simulator" action="Open simulator" />}
    </Card>
  </>;
}
