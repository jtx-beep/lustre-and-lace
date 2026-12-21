import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { getSessionUser } from "../auth/session";

/** True when a signed-in admin opened the storefront with ?__content=draft (via the proxy header). */
export const isContentPreview = cache(async (): Promise<boolean> => {
  const raw = (await headers()).get("x-ll-preview");
  if (!raw || new URLSearchParams(raw).get("content") !== "1") return false;
  return (await getSessionUser())?.role === "admin";
});
