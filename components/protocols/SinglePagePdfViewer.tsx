"use client";

import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist/legacy/build/pdf.mjs";
import { ArrowLeft, ChevronLeft, ChevronRight, House, Maximize2, Minimize2, RefreshCw, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type FormEvent } from "react";


const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;
const MAX_CANVAS_PIXELS = 6_000_000;
const controlClass = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-sm font-semibold text-slate-100 hover:border-sky-500 active:bg-slate-700 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400";

type ProtocolPdfViewerProps = {
  startPage?: number;
  endPage?: number;
  pdfUrl: string;
  protocolTitle: string;
  fallbackHref: string;
  backLabel?: string;
  manualMode?: boolean;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The protocol pages could not be rendered.";
}

function PdfPageCanvas({
  document,
  page,
  width,
  zoom,
  protocolTitle,
  onRendered,
  onError,
  onNavigate,
}: {
  document: PDFDocumentProxy;
  page: number;
  width: number;
  zoom: number;
  protocolTitle: string;
  onRendered: (page: number, size: string) => void;
  onError: (error: unknown) => void;
  onNavigate?: (page: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [links, setLinks] = useState<{ id: string; page: number; left: number; top: number; width: number; height: number }[]>([]);


  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    let active = true;
    let renderTask: RenderTask | null = null;

    document.getPage(page).then((pdfPage) => {
      if (!active) return;
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const viewport = pdfPage.getViewport({ scale: (width / baseViewport.width) * zoom });
      // Avoid enormous backing canvases on phones/tablets at high zoom.
      const outputScale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)));
      canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
      canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      renderTask = pdfPage.render({
        canvas,
        canvasContext: context,
        transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
        viewport,
      });
      if (onNavigate) {
        void pdfPage.getAnnotations({ intent: "display" }).then(async annotations => {
          const results = await Promise.all(annotations.filter(annotation => annotation.subtype === "Link" && annotation.dest).map(async annotation => {
            try {
              const destination = typeof annotation.dest === "string" ? await document.getDestination(annotation.dest) : annotation.dest;
              const target = destination?.[0];
              if (target == null) return null;
              const pageIndex = typeof target === "number" ? target : await document.getPageIndex(target);
              if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= document.numPages) return null;
              const [a, b, c, d, e, f] = viewport.transform;
              const [l, bottom, r, top] = annotation.rect;
              const points = [[l, bottom], [l, top], [r, bottom], [r, top]].map(([x,y]) => [a*x+c*y+e, b*x+d*y+f]);
              const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
              return { id: String(annotation.id), page: pageIndex + 1, left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs)-Math.min(...xs), height: Math.max(...ys)-Math.min(...ys) };
            } catch { return null; }
          }));
          if (active) setLinks(results.filter((link): link is NonNullable<typeof link> => link !== null));
        }).catch(() => { if (active) setLinks([]); });
      }
      return renderTask.promise;
    }).then(() => {
      if (active) onRendered(page, `${width}:${zoom}`);
    }, (error) => {
      if (active && getErrorMessage(error) !== "Rendering cancelled") onError(error);
    });

    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [document, onError, onRendered, page, width, zoom, onNavigate]);

  return <div className="relative mx-auto w-max">
    <canvas ref={canvasRef} aria-label={`${protocolTitle}, PDF page ${page}`} className="block max-w-none bg-white shadow" />
    {links.map(link => <button key={link.id} type="button" aria-label={`Go to PDF page ${link.page}`} title={`Go to page ${link.page}`} onClick={() => onNavigate?.(link.page)} className="absolute cursor-pointer border-0 bg-transparent hover:bg-sky-400/20 focus-visible:outline-2 focus-visible:outline-sky-600" style={{left:link.left, top:link.top,width:link.width,height:link.height}} />)}
  </div>;
}

export default function SinglePagePdfViewer({
  startPage = 1, endPage, pdfUrl, protocolTitle, fallbackHref, backLabel = "Back", manualMode = false,
}: ProtocolPdfViewerProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [renderedPages, setRenderedPages] = useState<Record<number, string>>({});
  const [reloadKey, setReloadKey] = useState(0);
  const [manualPage, setManualPage] = useState(startPage);
  const [requestedPage, setRequestedPage] = useState(String(startPage));
  const sourceUrl = pdfUrl.split("#")[0];
  const pages = manualMode ? [manualPage] : Array.from({ length: Math.max(0, (endPage ?? document?.numPages ?? 0) - startPage + 1) }, (_, index) => startPage + index);
  const pageSize = `${containerWidth}:${zoom}`;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      setContainerWidth(Math.max(0, Math.floor(entries[0].contentRect.width)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const oldOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";
    expandButton.current?.focus();
    return () => { window.document.body.style.overflow = oldOverflow; };
  }, [expanded]);

  useEffect(() => {
    let active = true;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    void import("pdfjs-dist/legacy/build/pdf.mjs").then(({ GlobalWorkerOptions, getDocument }) => {
      if (!active) return;
      GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      loadingTask = getDocument({ url: sourceUrl, wasmUrl: "/pdfjs/wasm/", cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/pdfjs/standard_fonts/" });
      loadingTask.promise.then(
        pdfDocument => active && setDocument(pdfDocument),
        loadingError => active && setError(getErrorMessage(loadingError))
      );
    }, loadingError => active && setError(getErrorMessage(loadingError)));
    return () => {
      active = false;
      void loadingTask?.destroy();
    };
  }, [sourceUrl, reloadKey]);

  const markRendered = useCallback((page: number, size: string) => {
    setRenderedPages(current => current[page] === size ? current : { ...current, [page]: size });
  }, []);
  const renderError = useCallback((renderError: unknown) => setError(getErrorMessage(renderError)), []);
  const readyCount = pages.filter(page => renderedPages[page] === pageSize).length;
  const loading = !error && (!document || readyCount !== pages.length);
  const loadingLabel = document
    ? manualMode ? `Loading PDF page ${manualPage}…` : `Loading protocol page ${Math.min(readyCount + 1, pages.length)} of ${pages.length}…`
    : "Loading protocol pages…";

  function retry() {
    setDocument(null);
    setError(null);
    setRenderedPages({});
    setReloadKey(current => current + 1);
  }

  const changePage = useCallback((page: number) => {
    if (!document || !Number.isInteger(page) || page < 1 || page > document.numPages) return;
    if (page !== manualPage) setRenderedPages(current => {
      const next = { ...current };
      delete next[page];
      return next;
    });
    setManualPage(page);
    setRequestedPage(String(page));
    // The selected source page must begin at its top, regardless of the previous scroll or zoom.
    containerRef.current?.scrollTo({ top: 0, left: 0 });
    if (!expanded) sectionRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }, [document, manualPage, expanded]);
  function goToPage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextPage = Number(requestedPage);
    if (document && Number.isInteger(nextPage) && nextPage >= 1 && nextPage <= document.numPages) changePage(nextPage);
    else setRequestedPage(String(manualPage));
  }
  function toggleExpanded() {
    setExpanded(current => !current);
  }
  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (!expanded) return;
    if (event.key === "Escape") {
      setExpanded(false);
      expandButton.current?.focus();
      return;
    }
    if (event.key === "Tab") {
      const controls = Array.from(sectionRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled])') ?? []);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && window.document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && window.document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }

  return (
    <section
      ref={sectionRef}
      aria-label={`${protocolTitle} PDF pages`}
      role={expanded ? "dialog" : undefined}
      aria-modal={expanded ? true : undefined}
      onKeyDown={handleKeys}
      className={expanded ? "fixed inset-0 z-50 flex min-h-0 flex-col bg-slate-950 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" : "min-w-0"}
    >
      <div className={`${expanded ? "shrink-0" : "sticky top-0 z-20 pt-[env(safe-area-inset-top)]"} border-b border-slate-700 bg-slate-950/95 px-2 pb-2 backdrop-blur`}>
        <div className="flex min-w-0 items-center gap-2 py-2">
          <Link href={fallbackHref} aria-label={backLabel} className={controlClass}><ArrowLeft aria-hidden="true" className="h-5 w-5" /><span className="sm:hidden">Back</span><span className="hidden sm:inline">{backLabel}</span></Link>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100" title={protocolTitle}>{protocolTitle}</span>
          <Link href="/" aria-label="Home" className={controlClass}><House aria-hidden="true" className="h-5 w-5" /></Link>
          <button ref={expandButton} type="button" onClick={toggleExpanded} aria-label={expanded ? "Exit expanded view" : "Expand PDF viewer"} aria-pressed={expanded} className={`${controlClass} border-sky-500/60 text-sky-200`}>
            {expanded ? <Minimize2 aria-hidden="true" className="h-5 w-5" /> : <Maximize2 aria-hidden="true" className="h-5 w-5" />}
            {expanded ? "Done" : "Expand"}
          </button>
        </div>
        <div className="flex items-center justify-center gap-2">
          <button type="button" onClick={() => setZoom(current => Math.max(MIN_ZOOM, current - ZOOM_STEP))} disabled={zoom <= MIN_ZOOM} className={controlClass} aria-label="Zoom out"><ZoomOut aria-hidden="true" className="h-5 w-5" /></button>
          <button type="button" onClick={() => { setZoom(1); containerRef.current?.scrollTo({ left: 0 }); }} className={`${controlClass} flex-1 max-w-48`} aria-label="Fit PDF to width">Fit width <span className="font-normal tabular-nums text-slate-400">{Math.round(zoom * 100)}%</span></button>
          <button type="button" onClick={() => setZoom(current => Math.min(MAX_ZOOM, current + ZOOM_STEP))} disabled={zoom >= MAX_ZOOM} className={controlClass} aria-label="Zoom in"><ZoomIn aria-hidden="true" className="h-5 w-5" /></button>
        </div>
        {manualMode && (
          <div className="mt-2 flex items-center justify-center gap-2" aria-label="Full manual page navigation">
            <button type="button" aria-label="Previous PDF page" onClick={() => changePage(manualPage - 1)} disabled={manualPage <= 1 || !document} className={controlClass}><ChevronLeft aria-hidden="true" className="h-5 w-5" /></button>
            <form onSubmit={goToPage} className="flex min-w-0 items-center gap-1.5 text-sm text-slate-300">
              <input type="number" inputMode="numeric" aria-label="PDF page number" min={1} max={document?.numPages ?? startPage} value={requestedPage} onChange={event => setRequestedPage(event.target.value)} disabled={!document} className="min-h-11 w-[4.25rem] rounded-lg border border-slate-700 bg-slate-900 px-2 text-center text-base text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-400" />
              <span className="whitespace-nowrap text-xs">of {document?.numPages ?? "…"}</span>
              <button type="submit" disabled={!document} className={controlClass}>Go</button>
            </form>
            <button type="button" aria-label="Next PDF page" onClick={() => changePage(manualPage + 1)} disabled={!document || manualPage >= document.numPages} className={controlClass}><ChevronRight aria-hidden="true" className="h-5 w-5" /></button>
          </div>
        )}
      </div>
      <div ref={containerRef} className={`${expanded ? "min-h-0 flex-1 overflow-auto overscroll-contain" : "min-h-96 overflow-x-auto"} relative bg-slate-900`} style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
        {error ? (
          <div className="p-4 text-sm text-rose-300"><p>Unable to load this protocol: {error}</p><div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={retry} className="min-h-11 rounded-lg bg-sky-600 px-4 font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"><RefreshCw aria-hidden="true" className="mr-2 inline h-4 w-4" />Retry</button><Link href={fallbackHref} className={controlClass}>Return to app</Link><a className={controlClass} href={sourceUrl} download>Download PDF</a></div></div>
        ) : (
          <div className="relative min-h-96 space-y-2 pb-2">
            {loading && <p aria-live="polite" className="pointer-events-none sticky top-0 z-10 bg-slate-900/90 p-2 text-center text-sm text-slate-200">{loadingLabel}</p>}
            {document && containerWidth > 0 && pages.map((page, index) => (
              <figure key={`${page}-${zoom}-${containerWidth}`} className="min-w-full w-max">
                <figcaption className="sticky left-0 py-2 text-center text-xs font-medium text-slate-400">{manualMode ? `PDF Page ${page} of ${document.numPages}` : `PDF Page ${page} • Page ${index + 1} of ${pages.length}`}</figcaption>
                <PdfPageCanvas document={document} page={page} width={containerWidth} zoom={zoom} protocolTitle={protocolTitle} onRendered={markRendered} onError={renderError} onNavigate={manualMode ? changePage : undefined} />
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
