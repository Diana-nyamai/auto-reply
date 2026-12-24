import { PageHeading } from "@/components/page-parts";
import { requireWorkspace } from "@/lib/auth/context";
import { getMockAccount } from "@/lib/instagram/accounts";
import { SimulatorForm } from "./simulator-form";

export const metadata = { title: "Event simulator" };

export default async function SimulatorPage() {
  const { workspace, canWrite } = await requireWorkspace();
  const account = await getMockAccount(workspace.id);
  return <><PageHeading title="Event simulator" description="Send a mock Instagram event to test a trigger, a reply, or a delivery failure." /><SimulatorForm connected={account?.status === "CONNECTED"} canWrite={canWrite} /></>;
}
