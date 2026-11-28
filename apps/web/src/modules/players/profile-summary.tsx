import { IntentLink as Link } from "@/modules/ui/intent-link";
import { ProfileAvatar } from "@/modules/media/profile-avatar";
import type { Sport } from "@/modules/games/contracts";
import { profileVi as copy } from "@/i18n/profile-vi";
import { playersVi } from "@/i18n/players-vi";
import { vi } from "@/i18n/vi";
import type { ProfileDetails, PlayTime, PlayStyle } from "./types";
import { SportFacts } from "@/modules/games/sport-facts";
import { AvailabilitySummary } from "./availability-summary";
import type { WeeklyAvailability } from "@/modules/games/time-domain";
import type { ReactNode } from "react";
import { CalendarClock, Flame, MapPin, PencilLine, Plus, Settings2, Sparkles, Tag, Trophy } from "lucide-react";
import { SportIcon } from "@/modules/ui/sport-icon";
import { redesignVi } from "@/i18n/redesign-vi";

export type ProfileSummaryData = {
  name: string;
  bio: string;
  city: string;
  sports: string[];
  details: ProfileDetails | null;
  time: PlayTime;
  style: PlayStyle;
  availability?: WeeklyAvailability | null;
};

export function ProfileSummary({
  profile,
  sports,
  owner = false,
  avatar,
  editPath = "/account/edit",
  visibility,
  actions,
  meta,
}: {
  profile: ProfileSummaryData;
  sports: (Pick<Sport, "id" | "name" | "profileField"> & { icon?: string })[];
  owner?: boolean;
  avatar?: string;
  editPath?: string;
  visibility?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  const sportsEdit = editPath + (editPath.includes("?") ? "&" : "?") + "section=sports#profile-sports";
  const styleLabel = playersVi.styles[profile.style];

  return (
    <div className="grid gap-6">
      <section className="sm-social-hero">
        <div className="sm-social-cover" aria-hidden="true" />
        <div className="sm-social-body">
          <div className="sm-social-top">
            <ProfileAvatar src={avatar} name={profile.name} />
            <div className="sm-social-identity">
              <h2 className="text-2xl font-extrabold tracking-tight wrap-anywhere sm:text-[26px]">{profile.name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="sm-profile-pill">
                  <MapPin size={14} aria-hidden="true" />
                  {profile.city}
                </span>
                <span className="sm-profile-pill sm-profile-pill-warm">
                  <Flame size={14} aria-hidden="true" />
                  {styleLabel}
                </span>
                {meta}
              </div>
              {profile.bio && (
                <p className="mt-3 max-w-2xl whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-slate-700">
                  {profile.bio}
                </p>
              )}
            </div>
            {(owner || actions) && (
              <div className="sm-profile-hero-actions">
                {owner ? (
                  <>
                    {visibility}
                    <Link warm={false} href={editPath} className="sm-btn-primary">
                      <PencilLine size={16} aria-hidden="true" />
                      {copy.edit}
                    </Link>
                    <Link warm={false} href="/settings" className="sm-btn-soft">
                      <Settings2 size={16} aria-hidden="true" />
                      {copy.settings}
                    </Link>
                  </>
                ) : actions}
              </div>
            )}
          </div>
          <dl className="sm-profile-stats">
            <div className="sm-profile-stat">
              <dt><Trophy size={15} aria-hidden="true" />{copy.stats.sports}</dt>
              <dd>{copy.sportsCount(profile.sports.length)}</dd>
            </div>
            <div className="sm-profile-stat">
              <dt><MapPin size={15} aria-hidden="true" />{copy.stats.area}</dt>
              <dd>{profile.city}</dd>
            </div>
            <div className="sm-profile-stat">
              <dt><Sparkles size={15} aria-hidden="true" />{copy.stats.style}</dt>
              <dd>{styleLabel}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="sports">
        <div className="flex items-center gap-2">
          <Trophy size={20} aria-hidden="true" className="text-emerald-700" />
          <h2 className="text-xl font-bold">{copy.sports}</h2>
          <span className="sm-count-badge">{profile.sports.length}</span>
        </div>
        <ul className="sm-profile-sports mt-3">
          {profile.sports.map((id) => {
            const sport = sports.find(s => s.id === id);
            const level = profile.details?.levels[id];
            const preference = profile.details?.preferences?.[id];
            const assessments = profile.details?.assessments?.[id] ?? [];
            const prefLabel = preference
              ? sport?.profileField?.options.find(o => o.id === preference)?.label.vi ?? preference
              : null;
            return (
              <li key={id} className="sm-surface sm-sport-profile-card">
                <h3 className="flex items-center gap-2.5 font-bold">
                  <span className="sm-sport-icon-badge" aria-hidden="true">
                    <SportIcon sportId={id} fallback={sport?.icon ?? <Trophy size={16} />} size={18} />
                  </span>
                  <span>{sport?.name.vi ?? id}</span>
                </h3>
                {assessments.length ? (
                  assessments.map((a, index) => <SportFacts key={index} assessment={a} />)
                ) : level ? (
                  <p className="mt-2 text-sm text-slate-700">
                    {(vi.levels as Record<string, string>)[level] ?? level} · {copy.legacy}
                  </p>
                ) : owner ? (
                  <Link warm={false} href={sportsEdit} className="sm-btn-soft mt-3">
                    <Plus size={15} aria-hidden="true" />
                    {redesignVi.profile.addLevel}
                  </Link>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">{copy.unknown}</p>
                )}
                {prefLabel && (
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    <Tag size={12} aria-hidden="true" />
                    {prefLabel}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="schedule" className="sm-surface">
        <div className="flex items-center gap-2">
          <CalendarClock size={20} aria-hidden="true" className="text-emerald-700" />
          <h2 className="text-xl font-bold">{copy.schedule}</h2>
        </div>
        <AvailabilitySummary schedule={profile.availability} legacy={playersVi.times[profile.time]} />
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600">
          <Flame size={15} aria-hidden="true" className="text-emerald-700" />
          {styleLabel}
        </p>
      </section>
    </div>
  );
}
