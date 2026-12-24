import { NextResponse, type NextRequest } from "next/server";
import { readJson, workspaceApi } from "@/lib/api";
import { createAutomation, listAutomations } from "@/lib/automation/store";
import { automationSchema } from "@/lib/automation/validation";

export function GET(request: NextRequest) {
  return workspaceApi(request, async ({ workspace }) => NextResponse.json(await listAutomations(workspace.id)));
}

export function POST(request: NextRequest) {
  return workspaceApi(request, async ({ workspace }) => {
    const data = await readJson(request, automationSchema);
    return NextResponse.json(await createAutomation(workspace.id, data), { status: 201 });
  });
}
