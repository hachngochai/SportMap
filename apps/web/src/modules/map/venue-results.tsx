import { memo, useMemo } from "react";
import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { discoveryVi as copy } from "@/i18n/discovery-vi";
import { uiVi } from "@/i18n/ui-vi";
import { uxV3Vi } from "@/i18n/ux-v3-vi";
import { uxV4Vi } from "@/i18n/ux-v4-vi";
import { vi } from "@/i18n/vi";
import type { Sport } from "@/modules/games/contracts";
import { ChipRow } from "@/modules/ui/chip-row";
import { ListCard } from "@/modules/ui/list-card";
import type { CatalogVenue, VenueDiscoveryResponse } from "./discovery-contract";
import { googleMapsPlaceUrl } from "./external-maps";
import { resolveVenuePhoto } from "./venue-media";
import { VenuePhoto } from "./venue-photo";

const distanceFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export const VenueResults = memo(function VenueResults({
  results,
  sports,
  selected,
  sample,
  wide,
  onFindExact,
  onFindGames,
  onLocate,
}: {
  results: VenueDiscoveryResponse["results"];
  sports: Sport[];
  selected?: string;
  sample: boolean;
  wide: boolean;
  onFindExact: (venue: CatalogVenue) => void;
  onFindGames: (venue: CatalogVenue) => void;
  onLocate?: (venue: CatalogVenue, button: HTMLElement) => void;
}) {
  const names = useMemo(() => new Map(sports.map((sport) => [sport.id, sport.name.vi])), [sports]);

  return (
    <ul className={`grid gap-4 ${wide ? "md:grid-cols-2 xl:grid-cols-3" : ""}`}>
      {results.map(({ venue, distanceKm }, index) => {
        const photo = resolveVenuePhoto(venue);
        const distanceLabel = distanceKm !== undefined ? vi.distance(distanceFormat.format(distanceKm)) : undefined;
        return (
          <ListCard
            as="li"
            key={venue.id}
            venueId={venue.id}
            title={venue.name}
            selected={selected === venue.id}
            className="deferred-card sm-venue-card"
            media={
              <VenuePhoto
                src={photo.src}
                sportId={photo.primarySport}
                alt={copy.venuePhotoAlt(venue.name)}
                eyebrow={sample ? copy.sampleVenue : copy.catalogVenue}
                distanceLabel={distanceLabel}
                realPhotoLabel={copy.realPhoto}
                symbolicPhotoLabel={copy.symbolicPhoto}
                isExactPhoto={photo.isExactPhoto}
                priority={index < 4}
              />
            }
            footer={
              <div className="flex w-full flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="primary-button flex-1 justify-center sm:flex-none"
                  onClick={() => onFindExact(venue)}
                >
                  {copy.gamesAtVenue}
                </button>
                <a
                  href={googleMapsPlaceUrl({
                    point: venue.point,
                    name: venue.name,
                    area: venue.area,
                    city: venue.city,
                    googleMapsCid: venue.googleMapsCid,
                    kind: venue.kind,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="filter-button inline-flex items-center justify-center gap-1.5"
                >
                  <Navigation size={15} aria-hidden="true" className="text-emerald-700" />
                  {copy.openGoogleMaps}
                </a>
              </div>
            }
          >
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-700">
              <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
              <span className="min-w-0 break-words">
                {venue.area || venue.city}
                {venue.area && venue.city && venue.area !== venue.city ? " · " + venue.city : ""}
              </span>
            </p>
            <ChipRow items={venue.sportIds.map((id) => names.get(id))} />
            {selected === venue.id && <p className="mt-1 text-xs font-semibold text-amber-800">{copy.selectedVenue}</p>}
            <details className="sm-card-details">
              <summary className="cursor-pointer">{uiVi.moreActions}</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="filter-button" onClick={() => onFindGames(venue)}>
                  {copy.gamesNearVenue}
                </button>
                {onLocate && (
                  <button
                    type="button"
                    className="filter-button"
                    onClick={(event) => onLocate(venue, event.currentTarget)}
                  >
                    {uxV3Vi.viewVenueMap}
                  </button>
                )}
                {!sample && (
                  <Link
                    prefetch={false}
                    className="filter-button"
                    href={`/venues/propose?venue=${encodeURIComponent(venue.id)}`}
                  >
                    {uxV4Vi.suggestVenue}
                  </Link>
                )}
                {!sample && (
                  <Link
                    prefetch={false}
                    href={`/games/new?venue=${encodeURIComponent(venue.id)}`}
                    className="filter-button"
                  >
                    {uxV3Vi.createAtVenue}
                  </Link>
                )}
              </div>
            </details>
          </ListCard>
        );
      })}
    </ul>
  );
});
