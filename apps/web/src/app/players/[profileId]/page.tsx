import Link from "next/link";
import { Sparkles, UserPlus } from "lucide-react";
import { PageBackButton } from "@/app/page-back-button";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { ProfileSummary } from "@/modules/players/profile-summary";
import { loadPublicPlayerPage } from "@/modules/players/public-profile";
import { playerCatalog } from "@/modules/players/service";
import { StartDirectButton } from "@/modules/chat/start-direct-button";
import { onboardingPath } from "@/modules/onboarding/contract";
import { playersVi } from "@/i18n/players-vi";
import { profileVi as copy } from "@/i18n/profile-vi";

export const dynamic = "force-dynamic";
// Visibility can change independently of the current browser.
export const unstable_dynamicStaleTime = 0;
export const metadata = { robots: { index: false, follow: false } };

export default async function PublicPlayer({ params }: { params: Promise<{ profileId: string }> }) {
  const { profileId } = await params;
  const [{ profile, labels, contactSports, canOnboard }, catalog] = await Promise.all([
    loadPublicPlayerPage(profileId),
    playerCatalog(),
  ]);
  const returnTo = "/players/" + profileId;
  const setup = canOnboard ? onboardingPath(returnTo) : "/account?returnTo=" + encodeURIComponent(returnTo);
  const firstSport = profile.sports[0]?.id;
  const avatarBase = process.env.SPORTMAP_AVATAR_ENABLED === "true" && process.env.SPORTMAP_FINDER_AVATAR_ENABLED === "true"
    && profile.has_avatar && firstSport ? "/api/players/avatar/" + profile.id + "/" + firstSport : undefined;
  const avatar = avatarBase ? avatarBase + (profile.avatar_tag ? "?t=" + encodeURIComponent(profile.avatar_tag) : "") : undefined;

  const iconById = new Map(catalog.sports.map(s => [s.id, s.icon]));
  const enrichedSports = labels.map(label => ({ ...label, icon: iconById.get(label.id) }));
  const primaryContactSport = profile.sports.find(sport => contactSports.includes(sport.id))?.id ?? contactSports[0];
  const sharedNames = contactSports
    .map(id => enrichedSports.find(s => s.id === id)?.name.vi)
    .filter((name): name is string => Boolean(name));

  return (
    <PageContainer>
      <PageBackButton href="/players" label={playersVi.title} />
      <PageHeader title={copy.title} description={copy.publicHelp} />
      <ProfileSummary
        avatar={avatar}
        sports={enrichedSports}
        meta={sharedNames.length > 0 ? (
          <span className="sm-profile-pill sm-profile-pill-shared">
            <Sparkles size={13} aria-hidden="true" />
            {copy.sharedSports(sharedNames.join(", "))}
          </span>
        ) : undefined}
        actions={primaryContactSport ? (
          <StartDirectButton variant="primary" profile={profile.id} sport={primaryContactSport} />
        ) : undefined}
        profile={{
          name: profile.name,
          bio: profile.bio,
          city: profile.city,
          availability: profile.availability,
          time: profile.time,
          style: profile.style,
          sports: profile.sports.map(sport => sport.id),
          details: {
            display_name: profile.name,
            bio: profile.bio,
            assessments: Object.fromEntries(profile.sports.map(sport => [sport.id, sport.assessments])),
            levels: Object.fromEntries(profile.sports.map(sport => [sport.id, sport.level])),
            preferences: Object.fromEntries(profile.sports.map(sport => [sport.id, sport.preference])),
          },
        }}
      />
      {!primaryContactSport && (
        <section className="sm-surface sm-connect-callout mt-6">
          <div className="flex items-start gap-3">
            <span className="sm-callout-icon" aria-hidden="true"><UserPlus size={20} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold">{copy.connectTitle}</h2>
              <p className="mt-1 text-sm text-slate-600">{copy.inviteHelp}</p>
              <Link prefetch={false} className="sm-btn-soft mt-3" href={setup}>
                {copy.edit}
              </Link>
            </div>
          </div>
        </section>
      )}
    </PageContainer>
  );
}
