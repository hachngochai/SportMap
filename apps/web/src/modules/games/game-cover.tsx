"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Image } from "lucide-react";
import { gameCoverVi } from "@/i18n/game-cover-vi";

export function GameCover({ imageUrl, fallback = gameCoverVi.illustration, alt = gameCoverVi.title, children }: {
  imageUrl?: string; fallback?: string; alt?: string; children?: ReactNode;
}) {
  const [loadedUrl, setLoadedUrl] = useState<string>();
  const loaded = Boolean(imageUrl && imageUrl === loadedUrl);
  const checkLoaded = useCallback((image: HTMLImageElement | null) => {
    // A fast authenticated image can finish loading before React hydrates.
    if (image?.complete && image.naturalWidth > 0) setLoadedUrl(imageUrl);
  }, [imageUrl]);
  return (
    <div className="mb-4">
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-emerald-50">
        {!loaded && <span className="grid justify-items-center gap-1 p-2 text-center text-sm text-emerald-900">
          <Image size={32} aria-hidden="true" />{fallback}
        </span>}
        {imageUrl && <img ref={checkLoaded} src={imageUrl} width={512} height={288} alt={alt} loading="lazy" decoding="async"
          className={`absolute inset-0 size-full object-cover ${loaded ? "" : "invisible"}`}
          onLoad={() => setLoadedUrl(imageUrl)} onError={() => setLoadedUrl(undefined)} />}
      </div>
      {loaded && children}
    </div>
  );
}
