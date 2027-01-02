export const compactManualPath = "/protocols/claiborne/claiborne-ems-compact-vehicle-manual.pdf";
export const printManualPath = "/protocols/claiborne/claiborne-ems-clinical-flowcharts-2026-11.pdf";

import { manualIndex } from "../data/print-manual-index.ts";

export const printManualPageCount = manualIndex.pageCount;

export function getManualProtocolPage(protocolId: string) {
  const entry = manualIndex.protocols[protocolId.toLowerCase() as keyof typeof manualIndex.protocols];
  return entry?.page ?? null;
}

function safeReturnHref(value: string | null) {
  if (value === "/" || value === "/settings" || value === "/protocols" ||
      (value && /^\/protocols\/[a-z0-9-]+\/[a-z0-9-]+\/viewer$/.test(value))) return value;
  return "/protocols";
}

export function getFullManualHref(page = 1, returnHref = "/protocols") {
  if (!Number.isInteger(page) || page < 1 || page > printManualPageCount) throw new Error("Invalid manual page.");
  return `/protocols/manual#${new URLSearchParams({ page: String(page), return: safeReturnHref(returnHref) })}`;
}

export function parseFullManualHash(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const requested = Number(params.get("page") ?? "1");
  const page = Number.isInteger(requested) && requested >= 1 && requested <= printManualPageCount ? requested : 1;
  return { page, returnHref: safeReturnHref(params.get("return")) };
}
