import { NextResponse, type NextRequest } from "next/server";
import { getWorkspaceContext } from "@/lib/auth/context";
import { z } from "zod";

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function logError(event: string, error: unknown) {
  const diagnostic = error instanceof Error ? error.name : "UnknownError";
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
  console.error(JSON.stringify({ level: "error", event, diagnostic, code }));
}

export async function readJson<T>(request: NextRequest, schema: z.ZodType<T>) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new RequestError(415, "Send a JSON request body.");
  }
  const body = await request.json().catch(() => { throw new RequestError(400, "Invalid JSON."); });
  const result = schema.safeParse(body);
  if (!result.success) throw new RequestError(422, result.error.issues[0].message);
  return result.data;
}

type Context = NonNullable<Awaited<ReturnType<typeof getWorkspaceContext>>>;

export async function workspaceApi(
  request: NextRequest,
  operation: (context: Context) => Promise<Response>,
) {
  try {
    const write = request.method !== "GET" && request.method !== "HEAD";
    if (write && request.headers.get("sec-fetch-site") === "cross-site") {
      throw new RequestError(403, "Cross-site writes are not allowed.");
    }
    const context = await getWorkspaceContext();
    if (!context) throw new RequestError(401, "Sign in to access this workspace.");
    if (write && !context.canWrite) throw new RequestError(403, "You do not have permission to make changes.");
    return await operation(context);
  } catch (error) {
    if (error instanceof RequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logError("workspace.request_failed", error);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
