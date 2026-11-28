"use client";
import dynamic from "next/dynamic";
import type {VenueChoice} from "./venue-picker";
import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import Link from "next/link";
import { Suspense,startTransition,useActionState, useEffect, useState,useRef } from "react";
import {unstable_rethrow} from "next/navigation";
import { participationVi } from "@/i18n/participation-vi";
import { productVi as ux } from "@/i18n/product-vi";
import { SkillGuide } from "./skill-guide";
import { vi } from "@/i18n/vi";
import { timeZoneLabel } from "@/i18n/time-zone";
import type { CreationCatalog } from "./creation-service";
import type { GameField } from "./contracts";
import { SessionFields } from "./session-fields";
import { sessionVi } from "@/i18n/session-vi";
import { positionVi } from "@/i18n/position-vi";
import { createGame,type CreateGameState } from "./creation-actions";
import { hasUnsavedChanges, UnsavedFormGuard } from "@/app/unsaved-form";
import {SportDomainEditor} from "./sport-domain-editor";
import {domainCopy} from "./sport-domain";
import {SessionPlaceFields} from "./session-place-fields";
import {nonCatalogLocationKind,type SessionLocationKind} from "./session-location";
import {sessionPresetVi} from "@/i18n/session-presets-vi";
import {presetAssessment,sessionPresets} from "./session-presets";
import {SessionCapacityFields} from "./session-capacity-fields";
import {sessionCapacityVi} from "@/i18n/session-capacity-vi";
import {usesBadmintonPlan} from "./badminton/plan";
import {usesPickleballPlan} from "./pickleball/plan";
import {usesTennisPlan} from "./tennis/plan";
import {usesBasketballPlan} from "./basketball/plan";
import {simultaneousCourtLimit} from "./court-plan";
import {pickleballV5Vi} from "@/i18n/pickleball-v5-vi";
import {badmintonVi} from "@/i18n/badminton-vi";
import {tennisV5Vi} from "@/i18n/tennis-v5-vi";
import {basketballV5Vi} from "@/i18n/basketball-v5-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { billiardsDiscipline, billiardsProgram } from "./billiards/plan";
import { isRunningWorkout, runFormat, runProgramForPreset } from "./running/plan";
import { runningV5Vi } from "@/i18n/running-v5-vi";
import { rideFormat, ridePrograms } from "./cycling/plan";
import { cyclingV5Vi } from "@/i18n/cycling-v5-vi";
import { poolPrograms, poolStroke } from "./swimming/plan";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { outdoorRouteVi } from "@/i18n/outdoor-route-vi";
import {sessionLocationVi as locationCopy} from "@/i18n/session-location-vi";
import {groupCalendarVi} from "@/i18n/group-calendar-vi";
import type {GroupPublication} from "../groups/publication";
import type {SessionTemplate} from "./session-template";
import {sessionTemplateVi} from "@/i18n/session-template-vi";
import {CreationReview} from "./creation-review";
import {ChevronDown, SlidersHorizontal, Sparkles, Ticket, Trophy} from "lucide-react";
import {redesignVi} from "@/i18n/redesign-vi";
import {cueMascotForSport} from "@/modules/ui/mascot-motion";

const VenuePicker = dynamic(() => import("./venue-picker").then(m => m.VenuePicker), {
  loading: () => <p role="status">{v3.venuePending}</p>,
});
const BadmintonPlanFields = dynamic(() => import("./badminton/plan-fields").then(m => m.BadmintonPlanFields));
const PickleballPlanFields = dynamic(() => import("./pickleball/plan-fields").then(m => m.PickleballPlanFields));
const TennisPlanFields = dynamic(() => import("./tennis/plan-fields").then(m => m.TennisPlanFields));
const BasketballPlanFields = dynamic(() => import("./basketball/plan-fields").then(m => m.BasketballPlanFields));
const BilliardsPlanFields = dynamic(() => import("./billiards/plan-fields").then(m => m.BilliardsPlanFields));
const RunningPlanFields = dynamic(() => import("./running/plan-fields").then(m => m.RunningPlanFields));
const CyclingPlanFields = dynamic(() => import("./cycling/plan-fields").then(m => m.CyclingPlanFields));
const SwimmingPoolFields = dynamic(() => import("./swimming/plan-fields").then(m => m.SwimmingPoolFields));

const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";

async function submitGame(previous: CreateGameState | null, form: FormData): Promise<CreateGameState | null> {
  try {
    return await createGame(previous, form);
  } catch (error) {
    unstable_rethrow(error);
    return { status: "error" };
  }
}

export function CreationForm({
  catalog,
  requestId,
  draft,
  publication,
  template,
  initialSport,
  initialCity,
  aa = false,
  sessionLocations = false,
  opponents = false,
  groups = false,
}: {
  catalog: CreationCatalog;
  requestId: string;
  draft?: { id: string; sport: string; city: string; description: string };
  publication?: GroupPublication;
  template?: SessionTemplate;
  initialSport?: string;
  initialCity?: string;
  aa?: boolean;
  sessionLocations?: boolean;
  opponents?: boolean;
  groups?: boolean;
}) {
  const [progressiveState, progressiveAction, progressivePending] = useActionState(createGame, null);
  const [clientState, action, clientPending] = useActionState(submitGame, null);
  const submission = clientState ?? progressiveState;
  const pending = clientPending || progressivePending;
  const initialVenue = catalog.initialVenue
    && (!draft || (catalog.initialVenue.cityId === draft.city && catalog.initialVenue.sportIds.includes(draft.sport)))
    && (!template || catalog.initialVenue.sportIds.includes(template.sport))
    ? catalog.initialVenue
    : null;
  const [sportId, setSportId] = useState(
    publication?.sport ?? draft?.sport ?? template?.sport ?? initialSport ?? catalog.initialVenue?.sportIds[0] ?? catalog.sports[0]?.id ?? "",
  );
  const [reuseTemplate, setReuseTemplate] = useState(!!template);
  const defaults = reuseTemplate ? template : undefined;
  const savedBrief = defaults?.brief;
  const lockedSport = !!publication || !!draft;
  const [locationKind, setLocationKind] = useState<SessionLocationKind>(publication?.location.kind ?? template?.location?.kind ?? "catalog");
  const meeting = publication?.location.kind === "meeting" ? publication.location : null;
  const nonCatalogKind = nonCatalogLocationKind(sportId);
  const locationSelect = useRef<HTMLSelectElement>(null);
  const [slots, setSlots] = useState(() =>
    publication
      ? String(Math.min(publication.capacity - Number(publication.hostPlays), catalog.sports.find(item => item.id === publication.sport)?.maxSlots ?? 1))
      : template?.capacity
      ? String(Math.max(1, Math.min(template.capacity.participantLimit - Number(template.capacity.hostPlays), catalog.sports.find(item => item.id === template.sport)?.maxSlots ?? 1)))
      : "1",
  );
  const [level, setLevel] = useState("all");
  const [courtCount, setCourtCount] = useState(
    () =>
      template?.brief.badminton?.courts.length ??
      template?.brief.pickleball?.courts.length ??
      template?.brief.tennis?.courts.length ??
      template?.brief.basketball?.courts.length ??
      template?.brief.billiards?.tables.length ??
      1,
  );
  const [courtFormat, setCourtFormat] = useState(template?.assessment?.formatId);
  const [byPosition, setByPosition] = useState(!!template?.positions);
  const [goalkeepers, setGoalkeepers] = useState(template?.positions?.goalkeeper.toString() ?? "1");
  const [outfield, setOutfield] = useState(template?.positions?.outfield.toString() ?? "2");
  const positionEnabled = sportId === "football" && byPosition;
  const [venue, setVenue] = useState<VenueChoice | null>(initialVenue);
  const [picker, setPicker] = useState(false);
  const [venueHint, setVenueHint] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  const [presetId, setPresetId] = useState(template?.preset ?? "");
  const [linkPresetId, setLinkPresetId] = useState("");
  const [draftBaseline, setDraftBaseline] = useState(0);
  const [nameSeed, setNameSeed] = useState(publication?.name.length === 2 ? undefined : publication?.name ?? template?.title);
  const presets = sessionLocations
    ? sessionPresets(sportId, opponents && !draft, groups && !draft).filter(item => !publication || item.destination === "game")
    : [];
  const preset = presets.find(item => item.id === presetId) ?? presets[0];
  const gamePreset = preset?.destination === "game" ? preset : undefined;
  const selectedLink = presets.find(item => item.id === linkPresetId);
  const linkPreset = selectedLink?.destination !== "game" ? selectedLink : undefined;
  const nameInput = useRef<HTMLInputElement>(null);
  const groupReview = useRef<HTMLInputElement>(null);
  const hasBadmintonPlan = sessionLocations && usesBadmintonPlan(sportId);
  const hasPickleballPlan = sessionLocations && usesPickleballPlan(sportId);
  const hasTennisPlan = sessionLocations && usesTennisPlan(sportId);
  const hasBasketballPlan = sessionLocations && usesBasketballPlan(sportId);
  const hasBilliardsPlan = sessionLocations && sportId === "billiards";
  const hasRunningPlan = sessionLocations && sportId === "running";
  const hasCyclingPlan = sessionLocations && sportId === "cycling";
  const hasOutdoorPlan = hasRunningPlan || hasCyclingPlan;
  const hasPoolPlan = sessionLocations && sportId === "swimming";
  const hasCourtPlan = hasBadmintonPlan || hasPickleballPlan || hasTennisPlan || hasBasketballPlan || hasBilliardsPlan;
  const basketballProgram = gamePreset?.id === "skills" ? "skills" : gamePreset?.id === "recruit" ? "recruit" : "pickup";
  const billiardsSession = billiardsProgram(gamePreset?.id);
  const billiardsDuel = hasBilliardsPlan && billiardsSession === "duel";
  const fillFourth = hasTennisPlan && gamePreset?.id === "fill-fourth";
  const openSlots = fillFourth || billiardsDuel ? "1" : slots;
  const [pickleballGuestPolicy, setPickleballGuestPolicy] = useState(true);
  const playingFormat = courtFormat ?? gamePreset?.formatId ?? "doubles";
  const tableDiscipline = billiardsDiscipline(playingFormat);
  const [choices, setChoices] = useState(template?.choices ?? {});
  const sport = catalog.sports.find(s => s.id === sportId);
  const copy = participationVi.create;
  const state = submission?.fields && submission.fields.target_sport_id !== sportId ? null : submission;
  const errors = state?.fieldErrors;

  useEffect(() => {
    const reveal = (el: HTMLElement | null) => {
      if (!el) return;
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (p instanceof HTMLDetailsElement) p.open = true;
      }
      el.focus();
    };
    if (state?.status === "group_entries_need_review") reveal(groupReview.current);
    if (state?.status === "invalid_location") reveal(locationSelect.current);
    if (state?.status === "invalid_preset") reveal(nameInput.current);
    if (
      state?.status === "invalid_badminton" ||
      state?.status === "invalid_pickleball" ||
      state?.status === "invalid_tennis" ||
      state?.status === "invalid_basketball" ||
      state?.status === "invalid_billiards"
    ) {
      const name = state.status.slice("invalid_".length) + "_court_count";
      reveal(document.querySelector<HTMLInputElement>("#creation-form [name=" + name + "]"));
    }
    if (state?.status === "billiards_duration") reveal(document.querySelector<HTMLInputElement>("#creation-form [name=brief-duration]"));
    if (state?.status === "billiards_average") reveal(document.querySelector<HTMLSelectElement>("#creation-form [data-context=averageContext]"));
    if (state?.status === "incompatible_billiards_table") reveal(opener.current);
    if (state?.status === "invalid_running") reveal(document.querySelector<HTMLSelectElement>("#creation-form [name=running_goal]"));
    if (state?.status === "invalid_cycling") reveal(document.querySelector<HTMLInputElement>("#creation-form [name=ride_distance]"));
    if (state?.status === "invalid_swimming") reveal(document.querySelector<HTMLSelectElement>("#creation-form [name=pool_length_kind]"));
    if (state?.status === "invalid_capacity" || state?.status === "invalid_tennis_slots") {
      const targetField = state.fieldErrors?.guest_count ? "guest_count" : state.fieldErrors?.simultaneous ? "simultaneous" : "participant_limit";
      reveal(document.querySelector<HTMLInputElement>(`#creation-form [name=${targetField}]`));
    }
  }, [state]);

  const error = (key: string) =>
    errors?.[key]?.length
      ? key === "description"
        ? copy.messages.invalid_description
        : key === "location_kind"
        ? locationCopy.invalid
        : key === "game_name"
        ? sessionPresetVi.invalid
        : copy.fieldErrors[key] ?? ux.fieldInvalid
      : null;
  const alert = (key: string) => error(key) && <span id={key + "-error"} role="alert" className="text-sm text-red-800">{error(key)}</span>;
  const fieldState = (key: string) => ({
    "aria-invalid": !!error(key),
    "aria-describedby": error(key) ? key + "-error" : undefined,
  });

  const gameFields =
    sport?.fields.filter(
      item =>
        !(
          (item.section && !sessionLocations) ||
          (aa && ["format", "style", "pace", "distance"].includes(item.id)) ||
          (positionEnabled && item.id === "position") ||
          (sportId === "running" && ["pace", "distance"].includes(item.id)) ||
          (sportId === "cycling" && item.id === "distance")
        ),
    ) ?? [];
  const choiceField = ({ id, label, options }: GameField) => (
    <label key={id} className="grid gap-2 text-sm font-semibold">
      {label.vi}
      <select
        name={"choice-" + id}
        {...fieldState("choice-" + id)}
        className={field}
        value={choices[id] ?? ""}
        onChange={event => setChoices({ ...choices, [id]: event.target.value })}
      >
        <option value="">{copy.unspecified}</option>
        {options.map(option => (
          <option key={option.id} value={option.id}>
            {option.label.vi}
          </option>
        ))}
      </select>
      {alert("choice-" + id)}
    </label>
  );

  const domainEditor = aa ? (
    <>
      <input type="hidden" name="game_level" value="all" />
      <SportDomainEditor
        key={sportId + ":" + (gamePreset?.id ?? "")}
        sportId={sportId}
        name="game_domain"
        initial={defaults?.assessment ?? (gamePreset ? presetAssessment(sportId, gamePreset) : undefined)}
        onAssessmentChange={
          hasCourtPlan
            ? value => {
                if (hasBilliardsPlan && billiardsDiscipline(value.formatId) !== tableDiscipline) setCourtCount(1);
                setCourtFormat(value.formatId);
              }
            : undefined
        }
      />
      {errors?.game_domain && <p role="alert" className="text-sm text-red-800">{domainCopy.invalid}</p>}
    </>
  ) : null;

  const advancedFields = gameFields.filter(item => item.section === "advanced");
  const mainFields = gameFields.filter(item => item.section !== "advanced");
  const runningProgram = runProgramForPreset(gamePreset?.id);
  const poolProgram = poolPrograms.find(program => program === gamePreset?.id) ?? "buddy";
  const hasLevelSection = !hasOutdoorPlan && !hasPoolPlan;
  const hasSportPlanSection =
    hasBadmintonPlan ||
    hasPickleballPlan ||
    hasTennisPlan ||
    hasBasketballPlan ||
    hasBilliardsPlan ||
    hasRunningPlan ||
    hasCyclingPlan ||
    hasPoolPlan ||
    mainFields.length > 0 ||
    advancedFields.length > 0;
  const levelHasError = !!(
    errors?.game_domain ||
    errors?.game_level ||
    state?.status === "billiards_average" ||
    state?.status === "invalid_positions" ||
    errors?.goalkeeper ||
    errors?.outfield
  );
  const planHasRequiredInput = (hasRunningPlan && isRunningWorkout(runningProgram)) || (hasPoolPlan && poolProgram !== "buddy");
  const planHasError =
    !!(
      state &&
      [
        "invalid_badminton",
        "invalid_pickleball",
        "invalid_tennis",
        "invalid_basketball",
        "invalid_billiards",
        "invalid_running",
        "invalid_cycling",
        "invalid_swimming",
      ].includes(state.status)
    ) || gameFields.some(item => !!error("choice-" + item.id));
  const capacityCostHasError =
    !!(state && ["invalid_capacity", "invalid_tennis_slots", "invalid_brief", "billiards_duration"].includes(state.status)) ||
    !!(
      errors?.participant_limit ||
      errors?.guest_count ||
      errors?.simultaneous ||
      errors?.duration ||
      errors?.amount ||
      errors?.unit ||
      errors?.booking
    );
  const timeZone = publication?.timeZone ?? (locationKind === "catalog" ? venue?.timeZone : undefined) ?? catalog.country.timeZone;

  // Keep the actual form values until redirect. Free text and time fields can
  // retain native input during hydration without a second copy in React state.
  return (
    <form
      id="creation-form"
      action={progressiveAction}
      onSubmit={event => {
        event.preventDefault();
        if (pending || event.currentTarget.querySelector("[data-loading-plan]")) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
      onReset={event => event.preventDefault()}
      onInvalidCapture={event => {
        for (let parent = (event.target as HTMLElement).parentElement; parent; parent = parent.parentElement) {
          if (parent instanceof HTMLDetailsElement) parent.open = true;
        }
      }}
      className="mt-5 grid gap-4"
    >
      <input type="hidden" name="request_id" value={requestId} />
      {draft && (
        <>
          <input type="hidden" name="source_intent" value={draft.id} />
          <p className="rounded-xl bg-emerald-50 p-3 text-sm">{sessionVi.intentConfirm}</p>
        </>
      )}
      {publication && (
        <>
          <input type="hidden" name="group_occurrence_id" value={publication.id} />
          <input type="hidden" name="group_occurrence_version" value={publication.version} />
          <input type="hidden" name="group_pricing_version" value={publication.pricing?.version ?? ""} />
          <input type="hidden" name="group_location" value={JSON.stringify(publication.location)} />
          {(publication.reserved > 0 || state?.status === "group_entries_need_review") && (
            <div className="grid gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              {publication.reserved > 0 && <p>{groupCalendarVi.reserved(publication.reserved)}</p>}
              <label className="flex min-h-11 items-center gap-2">
                <input
                  ref={groupReview}
                  type="checkbox"
                  name="group_allow_entry_reset"
                  aria-describedby={state?.status === "group_entries_need_review" ? "group-entry-error" : undefined}
                />
                {groupCalendarVi.allowEntryReset}
              </label>
              {state?.status === "group_entries_need_review" && (
                <p id="group-entry-error" role="alert" className="text-red-800">
                  {groupCalendarVi.entriesNeedReview}
                </p>
              )}
            </div>
          )}
        </>
      )}

      <section className="sm-surface grid gap-4 p-4 sm:p-5" aria-label={redesignVi.create.essentials}>
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <Sparkles size={16} aria-hidden="true" className="text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900">{redesignVi.create.essentials}</h2>
          </div>
          <p className="text-xs text-slate-500">{redesignVi.create.essentialsHint}</p>
        </div>

        <div className={presets.length ? "grid gap-3 sm:grid-cols-2" : "grid gap-3"}>
          <label className="grid gap-1.5 text-sm font-semibold">
            {copy.sport}
            {lockedSport && <input type="hidden" name="target_sport_id" value={sportId} />}
            <select
              name="target_sport_id"
              disabled={lockedSport}
              {...fieldState("target_sport_id")}
              className={field}
              value={sportId}
              onChange={event => {
                const control = event.currentTarget;
                if (!hasUnsavedChanges(control.form, control.name)) setDraftBaseline(value => value + 1);
                const next = control.value;
                setSportId(next);
                setReuseTemplate(false);
                setPresetId("");
                setLinkPresetId("");
                setNameSeed(undefined);
                setCourtFormat(undefined);
                setCourtCount(1);
                setChoices({});
                setByPosition(false);
                setLevel("all");
                setGoalkeepers("1");
                setOutfield("2");
                if (Number(slots) > (catalog.sports.find(item => item.id === next)?.maxSlots ?? 100)) setSlots("1");
                if (locationKind !== "catalog" && nonCatalogLocationKind(next) !== locationKind) setLocationKind("catalog");
                if (venue && !venue.sportIds.includes(next)) {
                  setVenue(null);
                  setVenueHint(v3.venueChanged);
                }
                cueMascotForSport(next);
              }}
            >
              {catalog.sports.map(s => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            {alert("target_sport_id")}
          </label>
          {!!presets.length && (
            <label className="grid gap-1.5 text-sm font-semibold">
              {sessionPresetVi.purpose}
              <select
                className={field}
                value={linkPreset?.id ?? preset?.id ?? ""}
                onChange={event => {
                  const next = presets.find(item => item.id === event.currentTarget.value);
                  if (!next) return;
                  if (next.destination !== "game") {
                    setLinkPresetId(next.id);
                    return;
                  }
                  setLinkPresetId("");
                  if (next.id === gamePreset?.id) return;
                  if (!hasUnsavedChanges(event.currentTarget.form)) setDraftBaseline(value => value + 1);
                  setPresetId(next.id);
                  setReuseTemplate(false);
                  setCourtFormat(undefined);
                  if (hasCourtPlan) setCourtCount(1);
                }}
              >
                {presets.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {linkPreset && (
          <Link
            prefetch={false}
            className="primary-button justify-self-start"
            href={
              linkPreset.destination === "opponents"
                ? "/intents?sport=" + encodeURIComponent(sportId) + "&purpose=opponent"
                : linkPreset.destination === "players"
                ? "/players?sport=" + encodeURIComponent(sportId)
                : linkPreset.destination === "swimming-guide"
                ? "/swimming/guide"
                : "/groups?sport=" + encodeURIComponent(sportId) + (linkPreset.id === "team-match" ? "&kind=team" : "")
            }
          >
            {sessionPresetVi.follow} · {linkPreset.label}
          </Link>
        )}

        <Suspense fallback={<p role="status" data-loading-plan>{ux.loadingPage}</p>}>
          <UnsavedFormGuard key={draftBaseline} />
          <div className={linkPreset ? "hidden" : "contents"}>
            {gamePreset && (
              <label className="grid gap-1.5 text-sm font-semibold">
                {sessionPresetVi.title}
                <input type="hidden" name="session_preset_id" value={gamePreset.id} />
                <input
                  key={sportId}
                  ref={nameInput}
                  name="game_name"
                  minLength={3}
                  maxLength={96}
                  required
                  className={field}
                  data-draft-default
                  defaultValue={nameSeed ?? [gamePreset.title, venue?.area].filter(Boolean).join(" · ").slice(0, 96)}
                  {...fieldState("game_name")}
                />
                {alert("game_name")}
              </label>
            )}
            {!sport ? (
              <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p>{ux.noVenue}</p>
                <Link href={"/intents?sport=" + encodeURIComponent(sportId)} className="sm-action-link mt-2">
                  {ux.intentHint}
                </Link>
              </div>
            ) : (
              <>
                <section className="grid gap-2" aria-label={copy.venue}>
                  {sessionLocations && !publication && (
                    <label className="grid gap-1.5 text-sm font-semibold">
                      {locationCopy.heading}
                      <select
                        name="location_kind"
                        ref={locationSelect}
                        className={field}
                        value={locationKind}
                        {...fieldState("location_kind")}
                        onChange={event => setLocationKind(event.target.value === "catalog" ? "catalog" : nonCatalogKind)}
                      >
                        <option value="catalog">{locationCopy.kind.catalog}</option>
                        <option value={nonCatalogKind}>{locationCopy.kind[nonCatalogKind]}</option>
                      </select>
                      {alert("location_kind")}
                    </label>
                  )}
                  {meeting ? (
                    <div className="rounded-lg border border-slate-200 p-3">
                      <p className="text-sm text-slate-600">{locationCopy.kind.meeting}</p>
                      <p className="font-semibold wrap-anywhere">{meeting.name}</p>
                      <p className="text-sm wrap-anywhere">{meeting.address}</p>
                    </div>
                  ) : locationKind === "catalog" ? (
                    <>
                      <input type="hidden" name="target_venue_id" value={venue?.id ?? ""} />
                      {initialVenue && venue?.id === initialVenue.id && <p className="text-sm text-slate-600">{v3.prefilledVenue}</p>}
                      {venue && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                          <p className="font-semibold">
                            {v3.venueSelected}: {venue.name}
                          </p>
                          <p className="text-sm text-slate-600">
                            {venue.area} · {venue.city}
                          </p>
                        </div>
                      )}
                      {!publication && (
                        <button
                          ref={opener}
                          type="button"
                          {...fieldState("target_venue_id")}
                          className="filter-button justify-self-start"
                          onClick={() => setPicker(true)}
                        >
                          {venue ? v3.changeVenue : v3.chooseVenue}
                        </button>
                      )}
                      {venueHint && <p role="status" className="text-sm">{venueHint}</p>}
                      {alert("target_venue_id")}
                      {!venue && (
                        <p className="text-xs text-slate-500">
                          {defaults ? sessionTemplateVi.noLocation : sessionLocations ? locationCopy.kind[nonCatalogKind] : v3.venueRequired}
                        </p>
                      )}
                    </>
                  ) : (
                    <SessionPlaceFields
                      kind={locationKind}
                      country={catalog.country}
                      initialCity={draft?.city ?? initialCity}
                      initial={defaults?.location?.kind === locationKind ? defaults.location : undefined}
                    />
                  )}
                </section>
                {picker && (
                  <VenuePicker
                    contextCityId={draft?.city ?? initialCity}
                    sportId={sportId}
                    country={catalog.country}
                    selected={venue}
                    sports={catalog.sports}
                    returnFocus={opener.current}
                    unlisted={
                      sessionLocations
                        ? {
                            label: locationCopy.kind[nonCatalogKind],
                            select: () => {
                              setPicker(false);
                              setLocationKind(nonCatalogKind);
                              requestAnimationFrame(() => locationSelect.current?.focus({ preventScroll: true }));
                            },
                          }
                        : undefined
                    }
                    onCancel={() => setPicker(false)}
                    onConfirm={next => {
                      setVenue(next);
                      setVenueHint("");
                      setPicker(false);
                    }}
                  />
                )}

                <div className={positionEnabled ? "grid gap-3" : "grid gap-3 sm:grid-cols-2 sm:items-start"}>
                  <label className="grid gap-1.5 text-sm font-semibold">
                    {hasOutdoorPlan ? outdoorRouteVi.departure : copy.start} ({timeZoneLabel(timeZone)})
                    <input
                      required
                      name="local_start"
                      type="datetime-local"
                      className={field}
                      defaultValue={publication?.startsAt ?? ""}
                      readOnly={!!publication}
                      data-draft-default
                      {...fieldState("local_start")}
                    />
                    {alert("local_start")}
                  </label>
                  {positionEnabled ? (
                    <fieldset {...fieldState("slots")} className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 sm:gap-3">
                      <legend className="px-1 text-sm font-semibold">{positionVi.heading}</legend>
                      <p className="col-span-2 text-xs text-slate-600">{positionVi.help}</p>
                      <label className="grid min-w-0 gap-1 text-sm font-semibold">
                        {positionVi.counts.goalkeeper}
                        <input
                          name="goalkeepers"
                          type="number"
                          min={0}
                          max={sport.maxSlots}
                          required
                          value={goalkeepers}
                          onChange={event => setGoalkeepers(event.target.value)}
                          {...fieldState("goalkeeper")}
                          className={field}
                        />
                        {alert("goalkeeper")}
                      </label>
                      <label className="grid min-w-0 gap-1 text-sm font-semibold">
                        {positionVi.counts.outfield}
                        <input
                          name="outfield_players"
                          type="number"
                          min={0}
                          max={sport.maxSlots}
                          required
                          value={outfield}
                          onChange={event => setOutfield(event.target.value)}
                          {...fieldState("outfield")}
                          className={field}
                        />
                        {alert("outfield")}
                      </label>
                      <input type="hidden" name="slots" value={Number(goalkeepers) + Number(outfield)} />
                      {alert("slots")}
                    </fieldset>
                  ) : (
                    <label className="grid gap-1.5 text-sm font-semibold">
                      {copy.slots}
                      <input
                        required
                        name="slots"
                        type="number"
                        min={1}
                        max={Math.min(sport.maxSlots, 100)}
                        className={field}
                        value={openSlots}
                        readOnly={fillFourth || billiardsDuel}
                        onChange={event => setSlots(event.target.value)}
                        aria-invalid={!!error("slots")}
                        aria-describedby={error("slots") ? "slots-help slots-error" : "slots-help"}
                      />
                      <span id="slots-help" className="text-xs font-normal text-slate-500">
                        {billiardsDuel ? billiardsV5Vi.duelSeats : ux.recruitHelp + " " + ux.individual}
                      </span>
                      {alert("slots")}
                    </label>
                  )}
                </div>

                <label className="grid gap-1.5 text-sm font-semibold">
                  <span>
                    {copy.description} <span className="font-normal text-slate-500">{copy.optional}</span>
                  </span>
                  <textarea
                    name="description"
                    {...fieldState("description")}
                    rows={2}
                    maxLength={500}
                    className={field}
                    defaultValue={draft?.description ?? template?.description ?? ""}
                    data-draft-default
                  />
                  <span className="text-xs font-normal text-slate-500">{copy.descriptionHint}</span>
                  {alert("description")}
                </label>
              </>
            )}
          </div>
        </Suspense>
      </section>

      <Suspense fallback={null}>
        <div className={linkPreset || !sport ? "hidden" : "grid gap-3"}>
          {(hasOutdoorPlan || hasPoolPlan) && <input type="hidden" name="game_level" value="all" />}
          {billiardsDuel && (
            <>
              <input type="hidden" name="host_plays" value="on" />
              <input type="hidden" name="participant_limit" value="2" />
              <input type="hidden" name="simultaneous" value="2" />
            </>
          )}

          {hasLevelSection && (
            <details className="sm-create-accordion" key={sportId + ":level"} open={levelHasError || undefined}>
              <summary className="sm-create-accordion-summary">
                <span className="flex items-center gap-2 font-semibold text-slate-900">
                  <Trophy size={16} aria-hidden="true" className="text-emerald-700" />
                  {redesignVi.create.levelAndFormat}
                </span>
                <span className="sm-create-accordion-meta">
                  <span>{redesignVi.create.optionalBadge}</span>
                  <ChevronDown size={16} aria-hidden="true" className="sm-create-chevron" />
                </span>
              </summary>
              <div className="sm-create-accordion-body">
                {sportId === "football" && (
                  <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      name="recruitment_by_position"
                      checked={positionEnabled}
                      onChange={event => {
                        setByPosition(event.target.checked);
                        setChoices({ ...choices, position: "" });
                      }}
                    />
                    {positionVi.enable}
                  </label>
                )}
                {aa ? (
                  domainEditor
                ) : (
                  <>
                    <label className="grid gap-2 text-sm font-semibold">
                      {copy.level}
                      <select
                        key={sportId}
                        name="game_level"
                        {...fieldState("game_level")}
                        className={field}
                        value={level}
                        onChange={event => setLevel(event.target.value)}
                      >
                        <option value="all">{vi.levels.all}</option>
                        {sport?.skillLevels.map(l => (
                          <option key={l} value={l}>
                            {(vi.levels as Record<string, string>)[l] ?? l}
                          </option>
                        ))}
                      </select>
                      {alert("game_level")}
                    </label>
                    <details className="text-sm text-slate-600">
                      <summary>{copy.level}</summary>
                      <SkillGuide sportId={sportId} />
                    </details>
                  </>
                )}
              </div>
            </details>
          )}

          {hasSportPlanSection && (
            <details
              className="sm-create-accordion"
              key={sportId + ":plan:" + (gamePreset?.id ?? "")}
              open={planHasError || planHasRequiredInput || undefined}
            >
              <summary className="sm-create-accordion-summary">
                <span className="flex items-center gap-2 font-semibold text-slate-900">
                  <SlidersHorizontal size={16} aria-hidden="true" className="text-emerald-700" />
                  {redesignVi.create.sportPlan}
                </span>
                <span className="sm-create-accordion-meta">
                  {!planHasRequiredInput && <span>{redesignVi.create.optionalBadge}</span>}
                  <ChevronDown size={16} aria-hidden="true" className="sm-create-chevron" />
                </span>
              </summary>
              <div className="sm-create-accordion-body">
                {hasBadmintonPlan && (
                  <BadmintonPlanFields
                    key={"badminton-plan:" + gamePreset?.id}
                    format={playingFormat}
                    initial={savedBrief?.badminton}
                    onCourtsChange={setCourtCount}
                    invalid={!!errors?.badminton_court_count}
                  />
                )}
                {hasPickleballPlan && (
                  <PickleballPlanFields
                    key={"pickleball-plan:" + gamePreset?.id}
                    format={playingFormat}
                    preset={gamePreset?.id}
                    initial={savedBrief?.pickleball}
                    onCourtsChange={setCourtCount}
                    onGuestPolicy={setPickleballGuestPolicy}
                    invalid={!!errors?.pickleball_court_count}
                  />
                )}
                {hasTennisPlan && (
                  <TennisPlanFields
                    key={"tennis-plan:" + gamePreset?.id}
                    format={playingFormat}
                    preset={gamePreset?.id}
                    initial={savedBrief?.tennis}
                    onCourtsChange={setCourtCount}
                    invalid={!!errors?.tennis_court_count}
                  />
                )}
                {hasBasketballPlan && (
                  <BasketballPlanFields
                    key={"basketball-plan:" + gamePreset?.id}
                    format={playingFormat}
                    program={basketballProgram}
                    initial={savedBrief?.basketball}
                    onCourtsChange={setCourtCount}
                    invalid={!!errors?.basketball_court_count}
                  />
                )}
                {hasBilliardsPlan && (
                  <BilliardsPlanFields
                    key={billiardsSession + ":" + tableDiscipline}
                    discipline={tableDiscipline}
                    program={billiardsSession}
                    initial={savedBrief?.billiards?.discipline === tableDiscipline ? savedBrief.billiards : undefined}
                    onTables={setCourtCount}
                    invalid={!!errors?.billiards_court_count}
                  />
                )}
                {hasRunningPlan && (
                  <RunningPlanFields
                    key={gamePreset?.id ?? "running"}
                    program={runningProgram}
                    initial={savedBrief?.running}
                    initialFormat={runFormat.safeParse(defaults?.assessment?.formatId ?? gamePreset?.formatId).data}
                    invalid={!!errors?.running_goal}
                  />
                )}
                {hasCyclingPlan && (
                  <CyclingPlanFields
                    key={gamePreset?.id ?? "cycling"}
                    program={ridePrograms.find(program => program === gamePreset?.id) ?? "social"}
                    initial={savedBrief?.cycling}
                    initialFormat={rideFormat.safeParse(defaults?.assessment?.formatId ?? gamePreset?.formatId).data}
                    invalid={!!errors?.ride_distance}
                  />
                )}
                {hasPoolPlan && (
                  <SwimmingPoolFields
                    key={gamePreset?.id ?? "swimming"}
                    program={poolProgram}
                    initial={savedBrief?.swimming}
                    initialGroupId={requestId}
                    format={poolStroke.safeParse(defaults?.assessment?.formatId ?? gamePreset?.formatId).data}
                    invalid={!!errors?.pool_length_kind}
                  />
                )}
                {mainFields.length > 0 && (
                  <fieldset className="grid gap-3 rounded-xl border border-slate-200 p-3">
                    <legend className="px-1 text-sm font-semibold">{copy.sportDetails}</legend>
                    {mainFields.map(choiceField)}
                  </fieldset>
                )}
                {advancedFields.length > 0 && (
                  <details
                    id="session-advanced-choices"
                    key={sportId + ":choices"}
                    open={advancedFields.some(item => !!error("choice-" + item.id)) || undefined}
                  >
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{sessionVi.advancedConditions}</summary>
                    <div className="mt-2 grid gap-3">{advancedFields.map(choiceField)}</div>
                  </details>
                )}
              </div>
            </details>
          )}

          <details className="sm-create-accordion" key={sportId + ":cost"} open={capacityCostHasError || undefined}>
            <summary className="sm-create-accordion-summary">
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <Ticket size={16} aria-hidden="true" className="text-emerald-700" />
                {redesignVi.create.costAndCapacity}
              </span>
              <span className="sm-create-accordion-meta">
                <span>{redesignVi.create.optionalBadge}</span>
                <ChevronDown size={16} aria-hidden="true" className="sm-create-chevron" />
              </span>
            </summary>
            <div className="sm-create-accordion-body">
              {!billiardsDuel && sessionLocations && (
                <SessionCapacityFields
                  key={sportId + ":" + (fillFourth ? "fourth" : defaults ? "template" : "default")}
                  includeGuests={!hasPickleballPlan || pickleballGuestPolicy}
                  byPosition={positionEnabled}
                  existing={defaults?.capacity ?? undefined}
                  suggestedRoster={
                    fillFourth
                      ? { hostPlays: true, guests: defaults ? 0 : 2 }
                      : publication
                      ? { hostPlays: publication.hostPlays, guests: 0 }
                      : undefined
                  }
                  openSlots={positionEnabled ? Number(goalkeepers) + Number(outfield) : Number(openSlots)}
                  invalid={!!errors?.participant_limit}
                  guestError={errors?.guest_count ? tennisV5Vi.invalidFourth : undefined}
                  simultaneousInvalid={!!errors?.simultaneous}
                  playingLimit={
                    hasCourtPlan && (!hasBasketballPlan || basketballProgram !== "skills")
                      ? simultaneousCourtLimit(courtCount, hasBilliardsPlan ? "singles" : playingFormat)
                      : undefined
                  }
                />
              )}
              {defaults && fillFourth && <p className="text-sm text-slate-600">{sessionTemplateVi.fourth}</p>}
              <SessionFields
                key={sportId + (defaults ? ":template" : "")}
                sportId={sportId}
                errors={errors}
                aa={aa}
                canConfirmBooking={locationKind === "catalog" && !hasBasketballPlan && !hasPoolPlan}
                initial={savedBrief}
                fixedPricing={publication?.pricing ?? undefined}
                allowDuration={!hasOutdoorPlan && !hasPoolPlan}
                scheduledDuration={
                  hasTennisPlan
                    ? { label: tennisV5Vi.courtTime, help: tennisV5Vi.courtTimeHelp, minutes: 90 }
                    : hasBilliardsPlan
                    ? { label: billiardsV5Vi.duration, help: billiardsV5Vi.durationHelp, minutes: 120, required: false }
                    : undefined
                }
              />
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button type="submit" className="primary-button" disabled={pending}>
              {copy.submit}
            </button>
            {gamePreset && sport && (
              <CreationReview
                sport={sportId}
                sportLabel={sport.label}
                timeZone={timeZone}
                locationKind={locationKind}
                place={meeting?.name ?? (locationKind === "catalog" ? venue?.name : undefined)}
                pending={pending}
              />
            )}
          </div>
          <p className="text-xs text-slate-500">{ux.pendingHelp}</p>
        </div>
      </Suspense>

      {state && state.status !== "group_entries_need_review" && !errors?.guest_count && (
        <p role="alert" className="text-sm text-red-800">
          {state.status === "invalid_tennis_slots"
            ? tennisV5Vi.invalidFourth
            : state.status === "stale_group_occurrence"
            ? groupCalendarVi.stalePublication
            : state.status === "billiards_duration"
            ? billiardsV5Vi.needTimeOrTarget
            : state.status === "billiards_average"
            ? billiardsV5Vi.averageContext
            : state.status === "incompatible_billiards_table"
            ? billiardsV5Vi.revision.incompatible
            : state.status === "invalid_billiards"
            ? billiardsV5Vi.invalid
            : state.status === "invalid_running"
            ? runningV5Vi.invalid
            : state.status === "invalid_cycling"
            ? cyclingV5Vi.invalid
            : state.status === "invalid_swimming"
            ? swimmingV5Vi.invalid
            : errors
            ? ux.formInvalid
            : state.status === "invalid_positions"
            ? positionVi.invalid
            : state.status === "invalid_brief"
            ? sessionVi.briefInvalid
            : state.status === "invalid_intent"
            ? sessionVi.intentInvalid
            : state.status === "invalid_location"
            ? locationCopy.invalid
            : state.status === "invalid_capacity"
            ? sessionCapacityVi.invalid
            : state.status === "invalid_preset"
            ? sessionPresetVi.invalid
            : state.status === "invalid_badminton"
            ? badmintonVi.invalid
            : state.status === "invalid_pickleball"
            ? pickleballV5Vi.invalid
            : state.status === "invalid_tennis"
            ? tennisV5Vi.invalid
            : state.status === "invalid_basketball"
            ? basketballV5Vi.invalid
            : copy.messages[state.status]}
        </p>
      )}
      <Link href="/intents" className="sm-action-link">
        {ux.intentHint}
      </Link>
    </form>
  );
}
