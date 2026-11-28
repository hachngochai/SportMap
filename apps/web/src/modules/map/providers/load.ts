import type { IMapProvider } from "./contract";
import { mapProviderId, resolveMapProvider } from "./registry";

const registry = {
  leaflet: async () => (await import("./leaflet")).leafletProvider,
  maplibre: async () => (await import("./maplibre")).mapLibreProvider,
};

export async function loadMapProvider(): Promise<IMapProvider> {
  return resolveMapProvider(mapProviderId(process.env.NEXT_PUBLIC_MAP_PROVIDER), registry);
}
