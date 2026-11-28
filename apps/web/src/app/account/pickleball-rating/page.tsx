import { notFound } from "next/navigation";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { requireUser } from "@/modules/auth/guard";
import { PageBackButton } from "@/app/page-back-button";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { pickleballV5Vi as copy } from "@/i18n/pickleball-v5-vi";
import { PickleballRatingForm } from "@/modules/games/pickleball/rating-form";
import { pickleballRatingPath, pickleballRatingType, pickleballRatings } from "@/modules/games/pickleball/ratings";
import { pickleballRatingTypes } from "@/modules/games/pickleball/plan";

export const metadata = { robots: { index: false, follow: false } };

export default async function PickleballRatingPage({ searchParams }: {
  searchParams: Promise<{ game?: string; saved?: string }>;
}) {
  if (!await sessionLocationsEnabled()) notFound();
  const query = await searchParams;
  const game = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/).safeParse(query.game).data;
  const { client } = await requireUser(pickleballRatingPath(game));
  const result = await client.rpc("sportmap_my_pickleball_ratings");
  if (result.error) throw new Error("Unable to load pickleball ratings.");
  const ratings = pickleballRatings.parse(result.data);
  const saved = pickleballRatingType.safeParse(query.saved).data;
  return <PageContainer>
    <PageBackButton href={game ? "/games/" + game + "/join" : "/account"} label={game ? copy.joinDestination : copy.accountDestination} />
    <PageHeader title={copy.ratingTitle} description={copy.ratingPrivacy} />
    <div className="mt-4 grid max-w-xl gap-3">
      {pickleballRatingTypes.map(type => {
        const current = ratings.find(rating => rating.rating_type === type);
        return <PickleballRatingForm key={type + ":" + (current?.version ?? 0)} type={type}
          current={current} saved={type === saved} requestId={crypto.randomUUID()} game={game} />;
      })}
    </div>
  </PageContainer>;
}
