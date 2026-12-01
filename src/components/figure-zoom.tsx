"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";

/**
 * Full-screen zoom for a figure or artwork (OpenSeadragon, loaded only when
 * opened). Mouse wheel, pinch, drag and the buttons all work; keyboard: + and -
 * zoom, 0 resets, arrow keys pan (OpenSeadragon's own keys).
 */
export function FigureZoom({ src, label, manifestUrl, onClose }: { src: string | null; label: string; manifestUrl?: string; onClose: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<any>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      if (!host.current) return;
      try {
        const OSD = (await import("openseadragon")).default;
        if (cancelled || !host.current) return;
        viewer.current = OSD({
          element: host.current,
          tileSources: { type: "image", url: src } as any,
          showNavigationControl: false,
          showNavigator: true,
          navigatorPosition: "BOTTOM_RIGHT",
          maxZoomPixelRatio: 4,
          visibilityRatio: 0.6,
          gestureSettingsMouse: { clickToZoom: false },
          crossOriginPolicy: false,
        });
        viewer.current.addHandler("open-failed", () => setFailed(true));
      } catch {
        setFailed(true);
      }
    }, 50);
    return () => {
      cancelled = true;
      clearTimeout(t);
      viewer.current?.destroy?.();
      viewer.current = null;
      setFailed(false);
    };
  }, [src]);

  const zoom = (f: number) => viewer.current?.viewport?.zoomBy(f).applyConstraints();

  return (
    <Dialog open={!!src} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[90dvh] w-[96vw] max-w-6xl flex-col gap-3 p-4 sm:p-5">
        <DialogTitle className="pr-8 font-display text-base">{label}</DialogTitle>
        <DialogDescription className="sr-only">Zoomable view of the image. Use the mouse wheel, pinch, or the buttons to zoom, and drag to move around.</DialogDescription>
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-[#111]">
          <div ref={host} className="absolute inset-0" data-testid="figure-zoom" />
          {failed && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">This image couldn&apos;t be opened for zooming.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => zoom(1.5)} aria-label="Zoom in"><Plus className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out"><Minus className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => viewer.current?.viewport?.goHome()} aria-label="Reset view"><RotateCcw className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => viewer.current?.setFullScreen?.(!viewer.current?.isFullPage?.())} aria-label="Full screen"><Maximize2 className="h-4 w-4" /></Button>
          {manifestUrl && (
            <a href={manifestUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs font-medium text-primary hover:underline" title="Open these figures in any IIIF viewer">
              IIIF manifest ↗
            </a>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
