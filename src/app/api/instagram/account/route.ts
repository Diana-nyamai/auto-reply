import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readJson, workspaceApi } from "@/lib/api";
import { getMockAccount, setMockConnection } from "@/lib/instagram/accounts";

export function GET(request: NextRequest) {
  return workspaceApi(request, async ({ workspace }) => NextResponse.json(await getMockAccount(workspace.id)));
}

export function PATCH(request: NextRequest) {
  return workspaceApi(request, async ({ workspace }) => {
    const input = await readJson(request, z.strictObject({ connected: z.boolean() }));
    return NextResponse.json(await setMockConnection(workspace.id, input.connected));
  });
}
