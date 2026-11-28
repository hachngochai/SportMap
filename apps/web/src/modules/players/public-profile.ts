import "server-only";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { hasAuthCookie } from "@/modules/auth/config";
import { createAuthClient } from "@/modules/auth/server";
import { discoveryCountryCode } from "@/modules/map/country-config";
import type { Sport } from "@/modules/games/contracts";
import type { SportAssessment } from "@/modules/games/sport-domain";
import type { WeeklyAvailability } from "@/modules/games/time-domain";
import type { PlayStyle, PlayTime } from "./types";
import { isPlayerProfileId } from "./public-profile-path";

export type ProfileSportLabel = Pick<Sport, "id" | "name" | "profileField">;

type ProfilePage = {
  status: "ok";
  profile: {
    id: string;
    name: string;
    bio: string;
    city: string;
    has_avatar: boolean;
    avatar_tag?: string | null;
    availability: WeeklyAvailability | null;
    time: PlayTime;
    style: PlayStyle;
    sports: { id: string; level: string; preference: string; assessments: SportAssessment[] }[];
  };
  labels: ProfileSportLabel[];
  contactSports: string[];
  canOnboard: boolean;
};

export async function loadPublicPlayerPage(profileId: string) {
  if (!isPlayerProfileId(profileId)) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  const login = "/login?next=" + encodeURIComponent("/players/" + profileId);
  if (!hasAuthCookie((await cookies()).getAll())) redirect(login);
  if (process.env.SPORTMAP_AA_ENABLED !== "true") notFound();

  const { data, error, status } = await client.rpc("sportmap_player_profile_page", {
    target_profile: profileId,
    country: discoveryCountryCode(),
    include_onboarding: process.env.SPORTMAP_V6_ENABLED === "true",
  });
  if (data?.status === "restricted" || (error?.code === "42501" && error.message === "SportMap account restricted")) {
    redirect("/account/restricted");
  }
  if (status === 401 || data?.status === "forbidden") redirect(login + "&reauth=1");
  if (error || data?.status === "not_ready") throw new Error("Public profile unavailable.");
  if (data?.status !== "ok") notFound();
  return data as ProfilePage;
}
