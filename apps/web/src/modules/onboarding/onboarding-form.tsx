"use client";

import {useEffect, useRef, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft, ArrowRight} from "lucide-react";
import {v6Vi as copy} from "@/i18n/v6-vi";
import {timeDomainVi} from "@/i18n/time-domain-vi";
import {ProfileDomainCollection} from "@/modules/games/sport-domain-editor";
import {AvailabilityEditor} from "@/modules/games/time-fields";
import type {WeeklyAvailability} from "@/modules/games/time-domain";
import {PlayAreaPicker} from "@/modules/players/play-area-picker";
import {ProfileErrors, ProfileField, profileFieldId, ProfileInput} from "@/modules/players/profile-field";
import {discoveryModes} from "@/modules/players/types";
import {goals} from "@/modules/preferences/appearance";
import type {playerCatalog} from "@/modules/players/service";
import type {OnboardingCommand, OnboardingState} from "./contract";
import {saveOnboarding} from "./actions";
import {PinoArt} from "@/modules/ui/pino-art";
import {SportIcon} from "@/modules/ui/sport-icon";
import type {MascotTrick} from "@/modules/ui/mascot-3d/animator";
import {sportToMascotCue} from "@/modules/ui/mascot-motion";

type Catalog = Awaited<ReturnType<typeof playerCatalog>>;
const text = copy.onboarding;
const commands = ["sports", "area", "finish"] as const;
const fields = new Set(["nickname","sport_ids","target_city","target_cell","availability"]);
const suggestedSchedules: Record<"evenings"|"weekendMornings",WeeklyAvailability> = {
  evenings: {version:1,timeZone:"Asia/Ho_Chi_Minh",flexible:false,
    intervals:[1,2,3,4,5].map(day=>({day,start:1080,end:1320,overnight:false}))},
  weekendMornings: {version:1,timeZone:"Asia/Ho_Chi_Minh",flexible:false,
    intervals:[6,7].map(day=>({day,start:360,end:660,overnight:false}))},
};

export function OnboardingForm({initial, catalog, destination, boundary}: {
  initial: OnboardingState; catalog: Catalog; destination: string; boundary: string | null;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [step, setStep] = useState(initial.step);
  const [reached, setReached] = useState(initial.step);
  const [sports, setSports] = useState(initial.draft.sports ?? []);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [gesture,setGesture] = useState<"idle"|"hello"|"react">(initial.status==="not_started" ? "hello" : "idle");
  const [trickState, setTrickState] = useState<{ trick?: MascotTrick; key: number }>({ key: 0 });
  const [quickSchedule,setQuickSchedule] = useState<keyof typeof suggestedSchedules|null>(null);
  const last = useRef<{fingerprint:string; id:string} | null>(null);
  const progress = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step !== initial.step || reached !== initial.step) progress.current?.focus();
  }, [initial.step, reached, step]);

  function submit(command: OnboardingCommand, form: FormData = new FormData()) {
    if (pending || done) return;
    const fingerprint = JSON.stringify([state.revision, command, [...form]]);
    if (last.current?.fingerprint !== fingerprint) last.current = {fingerprint, id:crypto.randomUUID()};
    const requestKey = last.current.id;
    setError("");
    setGesture("idle");
    startTransition(async () => {
      const result = await saveOnboarding({expected:state.revision, requestKey, command, boundary}, form)
        .catch(() => ({error:"network"}));
      if ("error" in result) {
        setError(result.error);
        requestAnimationFrame(() => {
          const field = document.getElementById(profileFieldId(result.error));
          const disclosure = field?.closest("details");
          if (disclosure) disclosure.open = true;
          (field ?? document.getElementById("onboarding-error"))?.focus();
        });
        return;
      }
      if (command!=="defer") setGesture("react");
      if (result.hasProfile || result.status === "ready" || command === "defer") {
        setDone(true);
        router.replace(destination);
        return;
      }
      setState(result);
      setStep(result.step);
      setReached(Math.max(reached, result.step) as OnboardingState["step"]);
    });
  }

  const activeFields = fields.has(error) || error.startsWith("sport_domains.") ? [error] : [];
  const generic = error === "conflict" ? copy.conflict : error === "session" ? copy.session :
    error === "network" ? copy.network : text.invalid;

  return <div className="v6-panel max-w-[680px]">
    <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div>
        <p className="text-sm font-semibold text-slate-600">{text.progress(step)}</p>
        <h1 ref={progress} tabIndex={-1} className="mt-2 text-2xl font-extrabold">{text.steps[step - 1]}</h1>
      </div>
      <span className="sm-animated-pino sm-onboarding-pino"
        data-mascot-state={gesture==="react"?"radar_hop":gesture==="hello"?"wave_welcome":"idle_breathe"}>
        <PinoArt pose={gesture==="react"?"radar":gesture==="hello"?"wave":"wave"} trick={trickState.trick} trickKey={trickState.key} autonomous size={84}/>
      </span>
      <progress className="col-span-2 h-1.5 w-full" max={3} value={step} aria-label={text.progress(step)}/>
    </div>
    <ProfileErrors.Provider value={activeFields}>
      <form onSubmit={event => {event.preventDefault(); submit(commands[step - 1], new FormData(event.currentTarget));}}>
        <fieldset hidden={step !== 1} disabled={step !== 1 || pending || done} className="v6-step grid gap-4">
          <legend className="sr-only">{text.steps[0]}</legend>
          <ProfileField name="nickname">
            <label className="field-label">{text.name}
              <ProfileInput errorField="nickname" name="nickname" autoComplete="nickname" required maxLength={32}
                aria-describedby="onboarding-name-help" defaultValue={initial.draft.name}/>
            </label>
            <p id="onboarding-name-help" className="text-sm text-slate-600">{text.nameHelp}</p>
          </ProfileField>
          <ProfileField name="sport_ids">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{text.sports}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {catalog.sports.map(sport => <label key={sport.id} className="v6-choice">
                  <input type="checkbox" name="sports" value={sport.id} checked={sports.includes(sport.id)}
                    disabled={!sports.includes(sport.id) && sports.length >= 5} onChange={event => {
                      const checked = event.target.checked;
                      setSports(current => checked ? [...current, sport.id] : current.filter(id => id !== sport.id));
                      if (checked) {
                        const cue = sportToMascotCue(sport.id);
                        const mapped: MascotTrick = cue === "juggle" || cue === "smash" || cue === "dunk" || cue === "scout" || cue === "somersault" || cue === "twirl" || cue === "signature" ? cue : "wave";
                        setTrickState(prev => ({ trick: mapped, key: prev.key + 1 }));
                      }
                    }}/>
                  <SportIcon sportId={sport.id} fallback={sport.icon} size={16} /><span>{sport.name.vi}</span>
                </label>)}
              </div>
            </fieldset>
          </ProfileField>
          <label className="field-label">{text.goal}
            <select name="goal" defaultValue={initial.draft.goal ?? ""}>
              <option value="">{text.none}</option>
              {goals.map(goal => <option key={goal} value={goal}>{text.goals[goal]}</option>)}
            </select>
          </label>
        </fieldset>
        {reached >= 2 && <fieldset hidden={step !== 2} disabled={step !== 2 || pending || done} className="v6-step grid gap-4">
          <legend className="sr-only">{text.steps[1]}</legend>
          <p className="text-sm text-slate-600">{text.areaHelp}</p>
          <PlayAreaPicker cities={catalog.cities} bounds={catalog.bounds} initialCity={initial.draft.city ?? ""}
            initialCell={initial.draft.cell ?? null} suggestProvince={step === 2}/>
          <fieldset className="grid gap-2" aria-describedby="onboarding-cell-help">
            <legend className="mb-2 text-sm font-semibold">{text.privacy}</legend>
            {discoveryModes.map(mode => <label key={mode} className="v6-choice">
              <input type="radio" name="mode" value={mode} defaultChecked={mode === (initial.draft.mode ?? "profile")}/>
              {text.visibility[mode]}
            </label>)}
          </fieldset>
          <p className="text-sm text-slate-600" id="onboarding-cell-help">{text.cellRequired}</p>
        </fieldset>}
        {reached >= 3 && <fieldset hidden={step !== 3} disabled={step !== 3 || pending || done} className="v6-step grid gap-3">
          <legend className="sr-only">{text.steps[2]}</legend>
          <p className="text-sm text-slate-600">{text.optional}</p>
          <details className="border-b border-slate-200">
            <summary className="cursor-pointer font-semibold">{text.schedule}</summary>
            <div className="mb-3 flex flex-wrap gap-2">
              {(["evenings","weekendMornings"] as const).map(choice=><button className="filter-button" type="button" key={choice}
                onClick={()=>setQuickSchedule(choice)}>{text[choice]}</button>)}
            </div>
            <ProfileField name="availability"><AvailabilityEditor key={quickSchedule??"new"}
              initial={quickSchedule?suggestedSchedules[quickSchedule]:null} legacy={timeDomainVi.unknown}/></ProfileField>
          </details>
          {(state.draft.sports ?? []).map(id => <details key={id} className="border-b border-slate-200">
            <summary className="cursor-pointer font-semibold">{catalog.sports.find(sport => sport.id === id)?.name.vi} · {text.level}</summary>
            <p className="mb-2 text-sm text-slate-600">{text.unknown}</p>
            <ProfileField name={"sport_domains." + id}><ProfileDomainCollection sportId={id}/></ProfileField>
          </details>)}
        </fieldset>}
        {error && !activeFields.length && <p id="onboarding-error" tabIndex={-1} role="alert" className="mt-3 text-sm text-red-800">
          {generic}
          {["conflict","session"].includes(error) && <button type="button" className="sm-action-link" onClick={() => location.reload()}>{copy.reload}</button>}
        </p>}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {step > 1 && <button type="button" className="filter-button" disabled={pending || done}
            onClick={() => {setError("");setGesture("idle");setStep((step - 1) as OnboardingState["step"]);}}>
            <ArrowLeft size={16} aria-hidden="true"/>{text.back}
          </button>}
          <button type="submit" className="primary-button" disabled={pending || done}>
            {pending ? copy.saving : step === 3 ? text.finish : text.next}<ArrowRight size={16} aria-hidden="true"/>
          </button>
          <button type="button" className="sm-action-link" disabled={pending || done} onClick={() => {
            const form = new FormData();
            if (step === 3) form.set("skip", "1");
            submit(step === 3 ? "finish" : "defer", form);
          }}>{step === 3 ? text.skipStep : text.defer}</button>
        </div>
      </form>
    </ProfileErrors.Provider>
  </div>;
}
