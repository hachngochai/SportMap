import type { IMapProvider } from "./contract";

export const mapProviderIds = ["maplibre", "leaflet"] as const;
export function mapProviderId(value: string | undefined): (typeof mapProviderIds)[number] {
  const id = value?.trim() || "maplibre";
  if (!mapProviderIds.some(known=>known===id)) throw new Error("Unsupported MAP_PROVIDER. Registered providers: " + mapProviderIds.join(", "));
  return id as (typeof mapProviderIds)[number];
}

export function validateLeafletTileUrl(template: string | undefined): void {
  if (template && /^https:\/\/[^/?#{}]+(?=[/?#]|$)/i.test(template)) {
    const url = URL.parse(template.replaceAll("{z}", "0").replaceAll("{x}", "0").replaceAll("{y}", "0"));
    if (url?.protocol === "https:" && !url.username && !url.password && !url.hash
      && ["{z}", "{x}", "{y}"].every(token => template.includes(token))
      && !/[{}]/.test(url.href.replace(/%7B|%7D/gi, "{"))) return;
  }
  throw new Error("MAP_PROVIDER=leaflet requires an HTTPS NEXT_PUBLIC_MAP_TILE_URL with {z}, {x} and {y} placeholders.");
}

export async function resolveMapProvider(id: string, registry: Readonly<Record<string, () => Promise<IMapProvider>>>): Promise<IMapProvider> {
  if (!Object.hasOwn(registry,id)) throw new Error("Map provider is not registered.");
  return registry[id]();
}
