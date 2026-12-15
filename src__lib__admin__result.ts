// Shared by server actions and client forms: no server imports here.
export interface ActionResult {
  ok: boolean;
  error: string | null;
  message?: string;
  fieldErrors?: Record<string, string>;
}

export const initialResult: ActionResult = { ok: false, error: null };

export function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = i.path.map(String).join(".");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
