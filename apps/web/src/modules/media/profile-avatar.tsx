"use client";
import { useEffect, useRef, useState } from "react";
import { UserRound } from "lucide-react";

function initials(name?: string) {
  if (!name) return "";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return [...parts[0]].slice(0, 2).join("").toLocaleUpperCase("vi");
  return ([...parts[0]][0] + [...parts[parts.length - 1]][0]).toLocaleUpperCase("vi");
}

export function ProfileAvatar({ src, name }: { src?: string; name?: string }) {
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => { setFailed(false); }, [src]);
  useEffect(() => {
    if (image.current?.complete && image.current.naturalWidth === 0) setFailed(true);
  }, [src, version]);
  useEffect(() => {
    const changed = () => { setFailed(false); setVersion(v => v + 1); };
    window.addEventListener("sportmap-avatar-changed", changed);
    return () => window.removeEventListener("sportmap-avatar-changed", changed);
  }, []);
  const size = "sm-avatar-ring size-[72px] shrink-0 rounded-full sm:size-[92px]";
  if (src && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        ref={image}
        key={version}
        src={src + (src.includes("?") ? "&" : "?") + "v=" + version}
        alt=""
        width={92}
        height={92}
        className={size + " object-cover"}
        onError={() => setFailed(true)}
      />
    );
  }
  const letters = initials(name);
  return (
    <span className={size + " sm-avatar-fallback grid place-items-center font-extrabold"} aria-hidden="true">
      {letters ? <span className="text-xl sm:text-2xl">{letters}</span> : <UserRound size={32} aria-hidden="true" />}
    </span>
  );
}

export function PlayerMiniAvatar({
  src,
  name,
  size = 38,
}: {
  src?: string;
  name?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (src && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={src}
        width={size}
        height={size}
        alt=""
        loading="lazy"
        className="shrink-0 rounded-full object-cover ring-2 ring-emerald-500/20"
        style={{ width: size, height: size }}
        onError={() => setFailed(true)}
      />
    );
  }
  const letters = initials(name);
  return (
    <span className="sm-suggestion-avatar shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      {letters || <UserRound size={Math.round(size * 0.48)} aria-hidden="true" />}
    </span>
  );
}
