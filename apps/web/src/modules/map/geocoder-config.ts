import "server-only";
import { createNominatimGeocoder, nominatimEndpoint } from "./geocoder";

const endpoint = process.env.GEOCODER_PROVIDER === "nominatim"
  ? nominatimEndpoint(process.env.GEOCODER_NOMINATIM_SEARCH_URL, process.env.NODE_ENV !== "production")
  : null;

export const externalGeocoder = endpoint ? createNominatimGeocoder(endpoint) : null;
