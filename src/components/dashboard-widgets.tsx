import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronDown, CircleCheck, CircleX, Instagram, MessageCircle, Plus, Send, Zap } from "lucide-react";
import { getReport, getActivity } from "@/lib/db/queries";
import { getMockAccount } from "@/lib/instagram/accounts";
import { displayDate } from "@/lib/utils";
import { Empty, EventIcon, Outcome } from "./page-parts";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

type Report = Awaited<ReturnType<typeof getReport>>;

export function OverviewHero() {
  return <section className="overview-hero">
    <div className="hero-copy">
      <span className="hero-label"><Zap size={13} /> Instagram automation</span>
      <h2>Put replies on autopilot.</h2>
      <p>Build a reply, pick a trigger, and test it with a simulated Instagram event.</p>
      <Button asChild><Link href="/simulator">Run a simulation <ArrowRight size={16} /></Link></Button>
    </div>
    <div className="hero-art" aria-hidden="true">
      <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
      <div className="flow-dots" />
      <div className="flow-card flow-incoming"><span className="tile tile-purple"><Instagram size={19} /></span><span><strong>New message</strong><small>Instagram DM</small></span></div>
      <div className="flow-bolt"><Zap size={24} fill="currentColor" /></div>
      <div className="flow-card flow-outgoing"><span className="tile tile-green"><Send size={17} /></span><span><strong>Reply sent</strong><small>Automation ran</small></span><Check size={15} className="flow-check" /></div>
    </div>
  </section>;
}

export function NewAutomation() {
  return <Button asChild><Link href="/automations/new"><Plus size={17} /> New automation</Link></Button>;
}

export function Metrics({ report, analytics = false }: { report: Report; analytics?: boolean }) {
  const metrics = [
    analytics
      ? { label: "Total executions", value: report.executions, icon: Zap, tone: "purple", detail: "Matched automation runs" }
      : { label: "Total automations", value: report.total, icon: Zap, tone: "purple", detail: `${report.active} active` },
    { label: "Messages processed", value: report.events, icon: MessageCircle, tone: "blue", detail: "Simulated DMs and comments" },
    { label: "Successful replies", value: report.succeeded, icon: CircleCheck, tone: "green", detail: "Sent by the mock provider" },
    { label: "Failed replies", value: report.failed, icon: CircleX, tone: "red", detail: `${report.blocked} blocked by eligibility rules` },
  ];

  return <div className="metrics-grid">{metrics.map(({ label, value, icon: Icon, tone, detail }) =>
    <Card key={label} className="metric-card">
      <div className="metric-top"><h2>{label}</h2><span className={`tile tile-${tone}`}><Icon size={19} /></span></div>
      <strong className="metric-value">{value.toLocaleString("en")}</strong>
      <span className="metric-detail">{detail}</span>
    </Card>)}</div>;
}

export function RangePicker({ days }: { days: number }) {
  return <form className="range-form">
    <label className="sr-only" htmlFor="days">Reporting range</label>
    <span className="select-wrap"><select id="days" name="days" className="field" defaultValue={days}>
      <option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option>
    </select><ChevronDown size={14} /></span><Button type="submit" variant="outline" size="sm">Apply</Button>
  </form>;
}

export function ActivityChart({ report }: { report: Report }) {
  const maxValue = Math.max(1, ...report.trend.flatMap((day) => [day.succeeded, day.failed]));
  const step = Math.max(1, Math.ceil(maxValue / 4));
  const max = step * 4;
  const width = 640;
  const height = 140;
  const x = (index: number) => index * width / (report.trend.length - 1);
  const y = (value: number) => 6 + (1 - value / max) * height;
  const success = report.trend.map((day, index) => `${x(index)},${y(day.succeeded)}`).join(" ");
  const failure = report.trend.map((day, index) => `${x(index)},${y(day.failed)}`).join(" ");
  const interval = report.trend.length <= 7 ? 1 : report.trend.length <= 14 ? 3 : 7;
  const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return <Card className="chart-card">
    <div className="panel-heading"><div><h2>Reply activity</h2><p>Simulated reply outcomes by day · UTC</p></div><RangePicker days={report.trend.length} /></div>
    <div className="chart-wrap">
      <div className="chart-axis" aria-hidden="true">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{tick * step}</span>)}</div>
      <div className="chart-figure">
        <svg viewBox={`0 0 ${width} ${height + 8}`} preserveAspectRatio="none" role="img" aria-label={`Daily replies, ${report.succeeded} successful and ${report.failed} failed in the selected period`}>
          <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--chart-primary)" stopOpacity=".23" /><stop offset="100%" stopColor="var(--chart-primary)" stopOpacity=".025" /></linearGradient></defs>
          {[0, 1, 2, 3, 4].map((tick) => <line key={tick} x1="0" x2={width} y1={y(tick * step)} y2={y(tick * step)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
          <polygon points={`0,${y(0)} ${success} ${width},${y(0)}`} fill="url(#chart-fill)" />
          <polyline points={success} stroke="var(--chart-primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round" />
          <polyline points={failure} stroke="var(--chart-failure)" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none" strokeLinejoin="round" />
        </svg>
        <div className="chart-dates">{report.trend.filter((_, index) => index % interval === 0 || index === report.trend.length - 1).map((day) => <span key={day.date.toISOString()}>{dateLabel.format(day.date)}</span>)}</div>
      </div>
      <table className="sr-only"><caption>Daily reply activity in UTC</caption><thead><tr><th>Date</th><th>Successful</th><th>Failed</th><th>Blocked</th></tr></thead><tbody>
        {report.trend.map((day) => <tr key={day.date.toISOString()}><th>{dateLabel.format(day.date)}</th><td>{day.succeeded}</td><td>{day.failed}</td><td>{day.blocked}</td></tr>)}
      </tbody></table>
    </div>
    <div className="chart-legend"><span><i /> Successful</span><span><i /> Failed</span></div>
  </Card>;
}

export function ConnectionCard({ account }: { account: Awaited<ReturnType<typeof getMockAccount>> }) {
  const connected = account?.status === "CONNECTED";
  return <Card className="connection-card">
    <div className="panel-heading"><div><h2>Instagram connection</h2><p>Workspace account</p></div><span className="tile tile-pink"><Instagram size={19} /></span></div>
    <div className="account-block"><strong>{account ? `@${account.username}` : "No account connected"}</strong><span>Mock Instagram provider</span>
      <span className={connected ? "badge badge-green" : "badge badge-neutral"}><span className="status-dot" />{connected ? "Connected" : account?.status === "EXPIRED" ? "Expired" : "Disconnected"}</span>
    </div>
    <p className="connection-note">Simulated replies stay inside this workspace.</p>
    <Button asChild variant="outline" className="w-full"><Link href="/settings">Manage connection <ArrowUpRight size={15} /></Link></Button>
  </Card>;
}

export function ActivityRows({ events, detailed = false }: { events: Awaited<ReturnType<typeof getActivity>>; detailed?: boolean }) {
  if (!events.length) return <Empty title="No incoming events yet" detail="Run a simulation to see messages, comments, and reply outcomes here." href="/simulator" action="Open simulator" />;
  return <ul className="activity-list">{events.map((event) => <li key={event.id} className="activity-row">
    <EventIcon kind={event.kind} />
    <div className="event-main">
      <strong>{event.execution?.automationName ?? (event.kind === "DM" ? "Incoming DM" : "Incoming comment")}</strong>
      <span>{event.contact ? `@${event.contact.username}` : "Unknown contact"} <span aria-hidden="true">·</span> {event.text}</span>
      {detailed && event.execution?.reason && <span className="event-detail"><ArrowDownRight size={13} /> {event.execution.reason}</span>}
      {detailed && event.execution?.reply && <span className="event-detail"><ArrowDownRight size={13} /> {event.execution.reply}</span>}
      {detailed && <span className="event-id">{event.idempotencyKey}</span>}
    </div>
    <div className="event-meta"><Outcome status={event.execution?.status} /><time dateTime={event.createdAt.toISOString()}>{displayDate(event.createdAt)}</time></div>
  </li>)}</ul>;
}
