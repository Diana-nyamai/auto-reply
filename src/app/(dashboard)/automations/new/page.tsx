import { notFound } from "next/navigation";
import { AutomationForm } from "@/components/automation-form";
import { BackLink, PageHeading } from "@/components/page-parts";
import { requireWorkspace } from "@/lib/auth/context";

export const metadata = { title: "New automation" };

export default async function NewAutomationPage() {
  if (!(await requireWorkspace()).canWrite) notFound();
  return <><BackLink href="/automations">Automations</BackLink><PageHeading title="New automation" description="Choose what triggers the automation and what it should reply." /><AutomationForm /></>;
}
