import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readJson, RequestError, workspaceApi } from "@/lib/api";
import { getAutomation, updateAutomation } from "@/lib/automation/store";
import { automationSchema } from "@/lib/automation/validation";
import { getDb } from "@/lib/db/client";

type Route = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Route) {
  return workspaceApi(request, async ({ workspace }) => {
    const { id } = await params;
    const automation = await getAutomation(workspace.id, id);
    if (!automation) throw new RequestError(404, "Automation not found.");
    return NextResponse.json(automation);
  });
}

export function PATCH(request: NextRequest, { params }: Route) {
  return workspaceApi(request, async ({ workspace }) => {
    const { id } = await params;
    const payload = await readJson(request, z.union([automationSchema, z.strictObject({ enabled: z.boolean() })]));
    try {
      return NextResponse.json(await updateAutomation(workspace.id, id, payload));
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
        throw new RequestError(404, "Automation not found.");
      }
      throw error;
    }
  });
}

export function DELETE(request: NextRequest, { params }: Route) {
  return workspaceApi(request, async ({ workspace }) => {
    const { id } = await params;
    const deleted = await getDb().automation.deleteMany({ where: { id, workspaceId: workspace.id } });
    if (!deleted.count) throw new RequestError(404, "Automation not found.");
    return new Response(null, { status: 204 });
  });
}
