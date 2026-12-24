import { headers } from "next/headers";
import { Instagram } from "lucide-react";
import { PageHeading } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getLiveAccounts, getMockAccount } from "@/lib/instagram/accounts";
import { instagramOAuthConfig } from "@/lib/instagram/meta-config";
import { displayDate } from "@/lib/utils";
import { ConnectionControl } from "./connection-control";

export const metadata = { title: "Settings" };

const connectionMessages = {
  connected: "Instagram connected. New comments can match automations with live replies disabled.",
  select_account: "Choose exactly one Instagram Professional account when authorizing AutoReply.",
  cancelled: "Instagram authorization was cancelled.",
  expired: "The connection session expired. Start again from Settings.",
  taken: "This Instagram account is already connected to another workspace.",
  subscription: "Instagram authorization succeeded. Meta could not subscribe the account to comments. Verify the webhook and field in the Meta app, then reconnect.",
  failed: "Instagram could not connect. Check the app configuration and try again.",
} as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ instagram?: string }> }) {
  const { workspace, canWrite, role, demo } = await requireWorkspace();
  const [account, liveAccounts, query, requestHeaders] = await Promise.all([
    getMockAccount(workspace.id), getLiveAccounts(workspace.id), searchParams, headers(),
  ]);
  const config = instagramOAuthConfig();
  const signInAddress = config ? new URL("/settings", config.NEXTAUTH_URL) : null;
  const canonicalHost = signInAddress?.host === requestHeaders.get("host");
  const message = typeof query.instagram === "string" && Object.hasOwn(connectionMessages, query.instagram)
    ? connectionMessages[query.instagram as keyof typeof connectionMessages]
    : null;
  const connected = account?.status === "CONNECTED";
  return <><PageHeading title="Settings" description="Manage your workspace and Instagram connections." />
    {!demo && <Card className="settings-card">
      <div className="panel-heading"><div><h2>Instagram Professional</h2><p>Connect one account to match real comments. Live replies are disabled.</p></div><span className="tile tile-pink"><Instagram size={20} /></span></div>
      {liveAccounts.length > 0 && <dl className="settings-details">{liveAccounts.map((live) => <div key={live.id}><dt>@{live.username}</dt><dd>
        {live.tokenExpiresAt && live.tokenExpiresAt <= new Date() ? "Reconnect required" : live.status === "CONNECTED" ? "Connected" : "Disconnected"}
      </dd></div>)}</dl>}
      <div className="settings-actions form-stack">
        {message && <p role="status">{message}</p>}
        {canWrite && (canonicalHost ? <form method="post" action="/api/instagram/connect">
          <Button type="submit">Connect Instagram</Button>
        </form> : signInAddress ? <Button asChild variant="outline"><a href={signInAddress.toString()}>Open the configured sign-in address</a></Button> :
          <p className="field-help">Instagram Login is awaiting Meta app configuration.</p>)}
      </div>
    </Card>}
    <Card className="settings-card">
      <div className="panel-heading"><div><h2>Mock Instagram account</h2><p>Connect the mock provider to enable the event simulator.</p></div><span className="tile tile-pink"><Instagram size={20} /></span></div>
      <dl className="settings-details"><div><dt>Username</dt><dd>{account ? `@${account.username}` : "—"}</dd></div><div><dt>Connection</dt><dd><span className={connected ? "badge badge-green" : "badge badge-neutral"}><span className="status-dot" />{connected ? "Connected" : account?.status === "EXPIRED" ? "Expired" : "Disconnected"}</span></dd></div><div><dt>Last updated · UTC</dt><dd>{account ? displayDate(account.updatedAt) : "—"}</dd></div></dl>
      {canWrite && <div className="settings-actions"><ConnectionControl connected={connected} /></div>}
    </Card>
    <Card className="settings-card"><div className="panel-heading"><div><h2>Workspace</h2></div></div><dl className="settings-details"><div><dt>Name</dt><dd>{workspace.name}</dd></div><div><dt>Your role</dt><dd>{role.toLowerCase()}</dd></div></dl></Card>
  </>;
}
