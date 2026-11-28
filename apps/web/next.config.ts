import type { NextConfig } from "next";
import { securityHeaders } from "./security-headers";
import { mapProviderId, validateLeafletTileUrl } from "./src/modules/map/providers/registry";

const mapProvider = mapProviderId(process.env.MAP_PROVIDER);
if (mapProvider === "leaflet") validateLeafletTileUrl(process.env.NEXT_PUBLIC_MAP_TILE_URL);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { staleTimes: { dynamic: 30, static: 180 }, optimizePackageImports: ["lucide-react"] },
  // Only this non-secret provider identifier is embedded into the browser bundle.
  env: { NEXT_PUBLIC_MAP_PROVIDER: mapProvider },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};

export default nextConfig;
