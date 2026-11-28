export type ResolvedVenuePhoto = {
  src: string | null;
  isExactPhoto: boolean;
  primarySport: string;
};

export function resolveVenuePhoto(venue: {
  id: string;
  sportIds?: readonly string[];
  photoUrl?: string;
}): ResolvedVenuePhoto {
  const primarySport = venue.sportIds?.[0] || "football";
  const custom = venue.photoUrl?.trim();
  if (custom && !custom.startsWith("/venues-media/")) {
    return {
      src: custom,
      isExactPhoto: true,
      primarySport,
    };
  }
  return {
    src: null,
    isExactPhoto: false,
    primarySport,
  };
}
