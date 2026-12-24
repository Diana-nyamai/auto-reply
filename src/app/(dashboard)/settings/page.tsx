import { Instagram } from "lucide-react";
import { PageHeading } from "@/components/page-parts";
import { Card } from "@/components/ui/card";
import { requireWorkspace } from "@/lib/auth/context";
import { getMockAccount } from "@/lib/instagram/accounts";
import { displayDate } from "@/lib/utils";
import { ConnectionControl } from "./connection-control";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { workspace, canWrite, role } = await requireWorkspace();
  const account = await getMockAccount(workspace.id);
  const connected = account?.status === "CONNECTED";
  return <><PageHeading title="Settings" description="Manage your workspace and mock Instagram connection." />
    <Card className="settings-card">
      <div className="panel-heading"><div><h2>Instagram account</h2><p>Connect the mock provider to enable the event simulator.</p></div><span className="tile tile-pink"><Instagram size={20} /></span></div>
      <dl className="settings-details"><div><dt>Username</dt><dd>{account ? `@${account.username}` : "—"}</dd></div><div><dt>Connection</dt><dd><span className={connected ? "badge badge-green" : "badge badge-neutral"}><span className="status-dot" />{connected ? "Connected" : account?.status === "EXPIRED" ? "Expired" : "Disconnected"}</span></dd></div><div><dt>Last updated · UTC</dt><dd>{account ? displayDate(account.updatedAt) : "—"}</dd></div></dl>
      {canWrite && <div className="settings-actions"><ConnectionControl connected={connected} /></div>}
    </Card>
    <Card className="settings-card"><div className="panel-heading"><div><h2>Workspace</h2></div></div><dl className="settings-details"><div><dt>Name</dt><dd>{workspace.name}</dd></div><div><dt>Your role</dt><dd>{role.toLowerCase()}</dd></div></dl></Card>
  </>;
}
