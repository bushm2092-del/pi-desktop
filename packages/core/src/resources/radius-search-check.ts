import type { MethodResult } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";

export async function checkRadiusSearch(): Promise<MethodResult<"models.radiusSearch.check">> {
  const signal = AbortSignal.timeout(10_000);
  try {
    const runtime = await createModelRuntime({ signal });
    const token = (await runtime.getAuth("radius", { signal }))?.auth.apiKey;
    if (!token) return { status: "sign_in_required" };
    const read = (path: string) => fetch(`https://radius.pi.dev/v1/${path}`, {
      headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal,
    });
    const context = await read("context");
    if (!context.ok) return failure(context.status);
    const identity = await context.json();
    const id = identity?.organization?.id;
    if (identity?.ok !== true || typeof id !== "string" || !id) return { status: "unavailable" };
    const response = await read(`organizations/${encodeURIComponent(id)}/web-search`);
    if (!response.ok) return failure(response.status);
    const settings = await response.json();
    if (settings?.ok === true) {
      switch (settings.option) {
        case "disabled":
        case "parallel_free_fast":
        case "parallel_zdr_fast":
        case "parallel_zdr_advanced":
          return { status: settings.option };
      }
    }
    return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}

function failure(code: number): MethodResult<"models.radiusSearch.check"> {
  if (code === 401) return { status: "sign_in_required" };
  if (code === 403) return { status: "forbidden" };
  return { status: "unavailable" };
}
