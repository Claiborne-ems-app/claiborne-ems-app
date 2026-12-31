"use client";

import Link from "next/link";
import { ArrowLeft, House } from "lucide-react";
import { useSyncExternalStore } from "react";
import BottomNav from "../navigation/BottomNav";
import SinglePagePdfViewer from "./SinglePagePdfViewer";
import { printManualPath, parseFullManualHash } from "../../lib/print-manual";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
function getHash() { return window.location.hash; }
function getServerHash() { return null; }

export default function FullManualViewer() {
  const hash = useSyncExternalStore<string | null>(subscribe, getHash, getServerHash);
  const { page, returnHref } = parseFullManualHash(hash ?? "");
  const backLabel = returnHref === "/settings" ? "Back to Settings" :
    returnHref === "/" ? "Back to Home" :
    returnHref === "/protocols" ? "Back to Protocols" : "Back to Protocol";

  return (
    <main className="min-h-screen bg-slate-950 pb-[calc(6rem+env(safe-area-inset-bottom))] text-white">
      {hash === null && <header className=" border-b border-slate-800 bg-slate-950/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link href={returnHref} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-semibold text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
            <ArrowLeft aria-hidden="true" className="h-5 w-5" />{backLabel}
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm font-semibold text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
            <House aria-hidden="true" className="h-4 w-4" />Home
          </Link>
        </div>
      </header>}
      <div className="mx-auto max-w-6xl px-1 pt-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-2">
          <h1 className="text-xl font-bold tracking-tight">Claiborne EMS Protocol Manual</h1>
          <a href={printManualPath} download className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-sky-300">Download PDF</a>
        </div>
        {hash === null ? <p role="status" className="text-slate-400">Opening manual…</p> :
          <SinglePagePdfViewer key={page} startPage={page} endPage={page} pdfUrl={printManualPath} protocolTitle="Claiborne EMS Protocol Manual" fallbackHref={returnHref} backLabel={backLabel} manualMode />}
      </div>
      <BottomNav />
    </main>
  );
}
