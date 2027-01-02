import Link from "next/link";
import PdfViewingMode from "./PdfViewingMode";
import { Download, FileText } from "lucide-react";
import { getFullManualHref, getManualProtocolPage, printManualPath } from "../../lib/print-manual";

type PdfViewerProps = {
  fallbackHref: string;
  detailsHref: string;
  pdfUrl: string;
  protocolTitle: string;
  protocolCode: string;
  protocolId: string;
  categoryTitle: string;
  pages: number | null;
  nativeContentAvailable: boolean;
};

export default function PdfViewer({
  fallbackHref,
  detailsHref,
  pdfUrl,
  protocolTitle,
  protocolCode,
  protocolId,
  categoryTitle,
  pages,
  nativeContentAvailable,
}: PdfViewerProps) {
  const manualPage = getManualProtocolPage(protocolId);
  const displayUrl = manualPage === null ? pdfUrl : printManualPath;
  return (
    <>
      <header className="px-2 pb-2 pt-3">
        <h1 className="text-xl font-bold sm:text-2xl">{protocolTitle}</h1>
        <p className="mt-1 text-sm text-slate-400">{categoryTitle} · {protocolCode} · {manualPage !== null ? "Clinical protocol flowchart" : pages ? `${pages} PDF ${pages === 1 ? "page" : "pages"}` : "PDF protocol"}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {manualPage !== null && <Link href={getFullManualHref(manualPage, `${detailsHref}/viewer`)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-700 px-3 text-sm font-semibold text-sky-300"><FileText aria-hidden="true" className="h-4 w-4" />Open Full Manual</Link>}
          <a href={displayUrl} download className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-700 px-3 text-sm font-semibold text-sky-300"><Download aria-hidden="true" className="h-4 w-4" />Download PDF</a>
          {manualPage !== null && <a href={pdfUrl} download className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-700 px-3 text-sm font-semibold text-sky-300">Download original protocol</a>}
          {nativeContentAvailable && <Link href={detailsHref} className="inline-flex min-h-11 items-center rounded-lg border border-slate-700 px-3 text-sm font-semibold text-sky-300">Protocol</Link>}
        </div>
        {!nativeContentAvailable && <p className="mt-2 text-sm text-slate-400">Mobile text is not yet available for this protocol.</p>}
      </header>

      <PdfViewingMode
        pdfUrl={displayUrl}
        startPage={manualPage ?? undefined}
        manualMode={manualPage !== null}
        protocolTitle={protocolTitle}
        fallbackHref={nativeContentAvailable ? detailsHref : fallbackHref}
      />

    </>
  );
}
