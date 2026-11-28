"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Move, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

export type CropState = {
  offsetX: number;
  offsetY: number;
  zoom: number;
};

export async function renderCroppedPng(
  file: File,
  outWidth: number,
  outHeight: number,
  crop: CropState
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width > 6000 || bitmap.height > 6000) {
      throw new Error("Image too large");
    }
    const canvas = document.createElement("canvas");
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    // Base scale fills the output box completely (object-fit: cover), then user zoom multiplies it
    const baseScale = Math.max(outWidth / bitmap.width, outHeight / bitmap.height);
    const scale = baseScale * crop.zoom;
    const drawW = bitmap.width * scale;
    const drawH = bitmap.height * scale;
    const maxPanX = Math.max(0, (drawW - outWidth) / 2);
    const maxPanY = Math.max(0, (drawH - outHeight) / 2);
    const dx = (outWidth - drawW) / 2 + crop.offsetX * maxPanX;
    const dy = (outHeight - drawH) / 2 + crop.offsetY * maxPanY;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, dx, dy, drawW, drawH);

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("PNG unavailable"))), "image/png")
    );
  } finally {
    bitmap.close();
  }
}

export function PhotoCropper({
  previewUrl,
  naturalWidth,
  naturalHeight,
  circular = false,
  wide = false,
  crop,
  onChange,
  labels,
}: {
  previewUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  circular?: boolean;
  wide?: boolean;
  crop: CropState;
  onChange: (next: CropState) => void;
  labels: {
    dragHint: string;
    zoom: string;
    reset: string;
  };
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    startOffsetX: number;
    startOffsetY: number;
    stageW: number;
    stageH: number;
  } | null>(null);

  const stageW = wide ? 320 : 240;
  const stageH = wide ? 180 : 240;

  const baseScale = Math.max(stageW / Math.max(1, naturalWidth), stageH / Math.max(1, naturalHeight));
  const drawW = naturalWidth * baseScale * crop.zoom;
  const drawH = naturalHeight * baseScale * crop.zoom;
  const maxPanX = Math.max(0, (drawW - stageW) / 2);
  const maxPanY = Math.max(0, (drawH - stageH) / 2);

  const tx = crop.offsetX * maxPanX;
  const ty = crop.offsetY * maxPanY;

  const clampOffset = useCallback((value: number) => Math.max(-1, Math.min(1, value)), []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    dragStart.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      startOffsetX: crop.offsetX,
      startOffsetY: crop.offsetY,
      stageW: rect.width || stageW,
      stageH: rect.height || stageH,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    const scaleX = start.stageW / stageW;
    const scaleY = start.stageH / stageH;
    const nextX = maxPanX > 0.5 ? clampOffset(start.startOffsetX + dx / (maxPanX * scaleX)) : 0;
    const nextY = maxPanY > 0.5 ? clampOffset(start.startOffsetY + dy / (maxPanY * scaleY)) : 0;
    onChange({ ...crop, offsetX: nextX, offsetY: nextY });
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStart.current?.pointerId === event.pointerId) {
      dragStart.current = null;
      setDragging(false);
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY < 0 ? 0.14 : -0.14;
      const nextZoom = Math.max(1, Math.min(3, Number((crop.zoom + delta).toFixed(2))));
      onChange({ ...crop, zoom: nextZoom });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [crop, onChange]);

  return (
    <div className="sm-cropper-wrap">
      <div
        ref={stageRef}
        className={`sm-cropper-stage ${wide ? "is-wide" : "is-square"} ${dragging ? "is-dragging" : ""}`}
        style={{ width: "100%", maxWidth: stageW, aspectRatio: wide ? "16 / 9" : "1 / 1" }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt=""
          draggable={false}
          className="sm-cropper-img"
          style={{
            width: `${(drawW / stageW) * 100}%`,
            height: `${(drawH / stageH) * 100}%`,
            transform: `translate(calc(-50% + ${(tx / stageW) * 100}%), calc(-50% + ${(ty / stageH) * 100}%))`,
          }}
        />
        {circular ? (
          <div className="sm-cropper-circle-mask" aria-hidden="true" />
        ) : (
          <div className="sm-cropper-grid-mask" aria-hidden="true" />
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
        <Move size={13} aria-hidden="true" className="shrink-0 text-emerald-700" />
        {labels.dragHint}
      </p>
      <div className="sm-cropper-controls">
        <button
          type="button"
          className="filter-button size-9 min-h-9 p-0"
          aria-label={labels.zoom + " -"}
          onClick={() => onChange({ ...crop, zoom: Math.max(1, Number((crop.zoom - 0.2).toFixed(2))) })}
        >
          <ZoomOut size={16} aria-hidden="true" />
        </button>
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={crop.zoom}
          aria-label={labels.zoom}
          className="min-w-0 flex-1 accent-emerald-700"
          onChange={(event) => onChange({ ...crop, zoom: Number(event.target.value) })}
        />
        <button
          type="button"
          className="filter-button size-9 min-h-9 p-0"
          aria-label={labels.zoom + " +"}
          onClick={() => onChange({ ...crop, zoom: Math.min(3, Number((crop.zoom + 0.2).toFixed(2))) })}
        >
          <ZoomIn size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="sm-btn-soft min-h-9 px-2.5 text-xs"
          onClick={() => onChange({ offsetX: 0, offsetY: 0, zoom: 1 })}
        >
          <RotateCcw size={13} aria-hidden="true" />
          {labels.reset}
        </button>
      </div>
    </div>
  );
}
