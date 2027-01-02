"use client";

import Link from "next/link";
import { ArrowLeft, House } from "lucide-react";
import SinglePagePdfViewer from "./SinglePagePdfViewer";
import { usePdfViewingMode } from "../settings/usePdfViewingMode";

type PdfViewingModeProps = {
  pdfUrl: string;
  protocolTitle: string;
  fallbackHref: string;
  startPage?: number;
  manualMode?: boolean;
};

export default function PdfViewingMode({
  pdfUrl,
  protocolTitle,
  fallbackHref,
  startPage,
  manualMode,
}: PdfViewingModeProps) {
  const { mode } = usePdfViewingMode();

  if (mode === "browser") {
    return (
      <section aria-label={`${protocolTitle} PDF document`}>
        <div className="sticky top-0 z-20 mb-3 flex items-center gap-2 bg-slate-950 px-2 py-2">
          <Link href={fallbackHref} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 px-3 text-sky-300"><ArrowLeft className="h-4 w-4" />Back</Link>
          <span className="min-w-0 flex-1 truncate text-sm text-slate-400">Browser PDF view</span>
          <Link href="/" aria-label="Home" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-700"><House className="h-4 w-4" /></Link>
        </div>
        <iframe
          key={pdfUrl}
          src={startPage ? `${pdfUrl}#page=${startPage}` : pdfUrl}
          title={`${protocolTitle} PDF document`}
          className="h-[70vh] min-h-96 w-full rounded-2xl border border-slate-800 bg-slate-900"
        />
      </section>
    );
  }

  return (
    <SinglePagePdfViewer
      key={pdfUrl}
      pdfUrl={pdfUrl}
      startPage={startPage}
      manualMode={manualMode}
      protocolTitle={protocolTitle}
      fallbackHref={fallbackHref}
    />
  );
}
