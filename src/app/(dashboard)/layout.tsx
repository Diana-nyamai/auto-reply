import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import { requireWorkspace } from "@/lib/auth/context";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const context = await requireWorkspace();
  return <Shell workspaceName={context.workspace.name} userName={context.user.name} demo={context.demo}>{children}</Shell>;
}
