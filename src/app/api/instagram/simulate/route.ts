import { NextResponse, type NextRequest } from "next/server";
import { readJson, workspaceApi } from "@/lib/api";
import { simulateEvent } from "@/lib/automation/simulate";
import { simulatorSchema } from "@/lib/automation/validation";

export function POST(request: NextRequest) {
  return workspaceApi(request, async ({ workspace }) => {
    const result = await simulateEvent(workspace.id, await readJson(request, simulatorSchema));
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  });
}
