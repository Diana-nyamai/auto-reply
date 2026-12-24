import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CircleAlert, CircleMinus, Inbox, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children && <div className="page-actions">{children}</div>}</div>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="back-link"><ArrowLeft size={15} />{children}</Link>;
}

export function Empty({ title, detail, href, action }: { title: string; detail: string; href?: string; action?: string }) {
  return <div className="empty-state"><span className="tile tile-purple"><Inbox size={20} /></span><h3>{title}</h3><p>{detail}</p>{href && <Button asChild variant="outline" size="sm"><Link href={href}>{action}</Link></Button>}</div>;
}

export function Outcome({ status }: { status: "SUCCEEDED" | "FAILED" | "BLOCKED" | "MATCHED" | undefined }) {
  if (status === "MATCHED") return <span className="badge badge-purple">Matched</span>;
  if (status === "SUCCEEDED") return <span className="badge badge-green"><Check size={13} />Replied</span>;
  if (status === "FAILED") return <span className="badge badge-red"><CircleAlert size={13} />Failed</span>;
  if (status === "BLOCKED") return <span className="badge badge-amber"><CircleMinus size={13} />Blocked</span>;
  return <span className="badge badge-neutral">No match</span>;
}

export function EventIcon({ kind }: { kind: "DM" | "COMMENT" }) {
  return kind === "DM"
    ? <span className="tile tile-blue"><Send size={16} /></span>
    : <span className="tile tile-purple"><MessageCircle size={17} /></span>;
}

export function ReplyDetails({ execution }: { execution: {
  action: string;
  reply: string | null;
  publicReply: string | null;
  reason: string | null;
} | null | undefined }) {
  if (!execution) return null;
  const { action, reply, publicReply, reason } = execution;
  return <>
    {reply && <span className="event-detail">{action === "PRIVATE_THEN_PUBLIC_REPLY" ? "Private reply: " : ""}{reply}</span>}
    {publicReply && <span className="event-detail">Public reply: {publicReply}</span>}
    {reason && <span className="event-detail">{reason}</span>}
  </>;
}
