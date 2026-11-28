"use client";

import {useEffect,useRef,useState} from "react";
import {selfDeviceLocation,deviceLocationOptions,type LocationFailure} from "./device-location";
import type {Bounds} from "./search";
import type {DeviceLocation} from "./location-types";

export type DeviceLocationStatus = "idle" | "locating" | "located" | "timeout" | "unsupported" | LocationFailure;

const fallbackLocationOptions: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 12_000,
  maximumAge: 300_000,
};

export function useDeviceLocation({
  bounds,
  autoLocate,
  onLocated,
}: {
  bounds: Bounds;
  autoLocate: boolean;
  onLocated: (location: DeviceLocation, automatic: boolean) => void;
}) {
  const [status, setStatus] = useState<DeviceLocationStatus>("idle");
  const [device, setDevice] = useState<DeviceLocation | null>(null);
  const generation = useRef(0);
  const manual = useRef(false);
  const alive = useRef(true);
  const started = useRef(false);
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ bounds, onLocated });

  function clearDeadline() {
    if (deadline.current) clearTimeout(deadline.current);
    deadline.current = null;
  }

  useEffect(() => {
    latest.current = { bounds, onLocated };
  }, [bounds, onLocated]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      generation.current += 1;
      clearDeadline();
    };
  }, []);

  function cancel() {
    manual.current = true;
    generation.current += 1;
    clearDeadline();
    setStatus("idle");
  }

  function locate(automatic = false) {
    if (!automatic) {
      manual.current = true;
      started.current = true;
    }
    if (typeof window === "undefined" || !navigator.geolocation || !window.isSecureContext) {
      setStatus(automatic ? "idle" : "unsupported");
      return;
    }

    const request = ++generation.current;
    clearDeadline();
    setDevice(null);
    setStatus("locating");

    const isCurrent = () => alive.current && generation.current === request;

    // Bound UI waiting state in case mobile WebView/browser drops callbacks silently.
    deadline.current = setTimeout(() => {
      if (isCurrent()) {
        generation.current += 1;
        setStatus(automatic ? "idle" : "timeout");
      }
    }, 22_000);

    const handleSuccess = (position: GeolocationPosition) => {
      if (!isCurrent()) return;
      clearDeadline();
      const point = selfDeviceLocation(position.coords, latest.current.bounds, position.timestamp);
      if (typeof point === "string") {
        setDevice(null);
        setStatus(automatic ? "idle" : point);
        return;
      }
      setDevice(point);
      setStatus("located");
      latest.current.onLocated(point, automatic);
    };

    const handleFinalError = (error: GeolocationPositionError) => {
      if (!isCurrent()) return;
      clearDeadline();
      setDevice(null);
      // Never surface a scary "denied" error banner when the user dismisses or declines
      // the permission prompt; return cleanly to neutral idle state.
      if (error.code === 1 || automatic) {
        setStatus("idle");
        return;
      }
      setStatus(error.code === 3 ? "timeout" : "unavailable");
    };

    // CRITICAL FOR MOBILE (iOS Safari, Chrome iOS, Android WebViews):
    // Call navigator.geolocation.getCurrentPosition() SYNCHRONOUSLY inside the user click handler
    // without awaiting navigator.permissions.query() first, so transient user-gesture activation
    // is preserved and the native OS/browser permission dialog always opens reliably.
    try {
      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        (error) => {
          if (!isCurrent()) return;
          if (error.code === 1) {
            handleFinalError(error);
            return;
          }
          // Resilient mobile fallback: if coarse/network fix times out or fails indoors,
          // retry once with high-accuracy GPS + cached fix tolerance.
          try {
            navigator.geolocation.getCurrentPosition(handleSuccess, handleFinalError, fallbackLocationOptions);
          } catch {
            handleFinalError(error);
          }
        },
        deviceLocationOptions,
      );
    } catch {
      if (isCurrent()) {
        clearDeadline();
        setStatus(automatic ? "idle" : "unavailable");
      }
    }
  }

  // Per SECURITY.md §2: if permission is revoked while the page is open, immediately clear
  // any displayed device coordinates without surfacing an intrusive error state.
  useEffect(() => {
    let disposed = false;
    let permission: PermissionStatus | undefined;
    const onPermissionChange = () => {
      if (!alive.current || permission?.state !== "denied") return;
      generation.current += 1;
      clearDeadline();
      setDevice(null);
      setStatus("idle");
    };
    const check = () => {
      void navigator.permissions
        ?.query({ name: "geolocation" })
        .then((value) => {
          if (disposed) return;
          if (permission) permission.onchange = null;
          permission = value;
          permission.onchange = onPermissionChange;
          onPermissionChange();
        })
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      disposed = true;
      if (permission) permission.onchange = null;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Optional proactive auto-locate ONLY when browser permission is ALREADY granted
  // (never opens an unprompted native permission dialog on page load).
  useEffect(() => {
    if (!autoLocate || started.current) return;
    let cancelled = false;
    void navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => {
        if (!cancelled && !manual.current && permission.state === "granted") {
          started.current = true;
          locate(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoLocate]);

  return { status, device, locate, cancel };
}
