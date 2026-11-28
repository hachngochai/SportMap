"use client";

import { vi } from "@/i18n/vi";

export default function DiscoveryError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <h1 className="text-2xl font-bold">{vi.discoveryUnavailable}</h1>
      <button type="button" className="primary-button mt-4" onClick={reset}>{vi.retry}</button>
    </main>
  );
}
