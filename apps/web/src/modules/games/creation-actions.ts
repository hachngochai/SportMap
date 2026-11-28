"use server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {z} from "zod";
import {skillLevels} from "./skill-levels";
import {allowsAuthMutation,createAuthClient} from "@/modules/auth/server";
import {footballPositions} from "./positions";
import {briefSchema,briefFromForm} from "./session-brief";
import {readGameCreationErrors} from "./creation-service";
import {aaEnabled} from "@/config/aa";
import {parseAssessment, type SportAssessment} from "./sport-domain";
import {parseSessionLocationForm} from "./session-location";
import {sessionGamePreset,sessionPresetVersion} from "./session-presets";
import {capacityFromForm,initialGuestPositions} from "./session-capacity";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {discoveryCountryCode} from "@/modules/map/country-config";
import {badmintonFromForm, usesBadmintonPlan} from "./badminton/plan";
import {pickleballAllowsGuests, pickleballFromForm, usesPickleballPlan} from "./pickleball/plan";
import {tennisFromForm, tennisV5CapacityMatches, usesTennisPlan} from "./tennis/plan";
import {basketballCapacityMatches, basketballFromForm, usesBasketballPlan} from "./basketball/plan";
import { billiardsAssessmentMatches, billiardsCapacityMatches, billiardsFromForm } from "./billiards/plan";
import { runFormat, runningAssessment, runningFromForm, runningMatchesPreset } from "./running/plan";
import { cyclingAssessment, cyclingFromForm, cyclingMatchesFormat, rideFormat } from "./cycling/plan";
import { poolStroke, swimmingAssessment, swimmingPoolFromForm } from "./swimming/plan";
import {simultaneousCourtLimit} from "./court-plan";
import {readGroupPublicationForm, readGroupPublicationLocation} from "../groups/publication";
const id=z.string().trim().min(1).max(80);
const input=z.object({request_id:z.uuid(),target_sport_id:id,target_venue_id:z.string().trim().max(160).default(""),
 local_start:z.iso.datetime({local:true,precision:-1}).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
 slots:z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)),game_level:z.enum(["all",...skillLevels])});
export type CreateGameState={status:"invalid"|"invalid_description"|"forbidden"|"limit"|"error"|"invalid_brief"|"invalid_intent"|"invalid_positions"|"invalid_location"|"invalid_capacity"|"invalid_preset"|"invalid_badminton"|"invalid_pickleball"|"invalid_tennis"|"invalid_tennis_slots"|"invalid_basketball"|"invalid_billiards"|"billiards_duration"|"billiards_average"|"incompatible_billiards_table"|"invalid_running"|"invalid_cycling"|"invalid_swimming"|"stale_group_occurrence"|"group_entries_need_review";fieldErrors?:Record<string,string[]>;fields?:Record<string,string>};
export async function createGame(_previous:CreateGameState|null,form:FormData):Promise<CreateGameState>{
 if(!await allowsAuthMutation())return{status:"forbidden"};
 const client=await createAuthClient({writeCookies:true});if(!client)return{status:"forbidden"};
 const fields=Object.fromEntries([...form.entries()].filter(([key,value])=>typeof value==="string"&&value.length<=500&&(/^(request_id|target_sport_id|target_venue_id|local_start|slots|game_level|description|source_intent)$/.test(key)||key.startsWith("choice-")||key.startsWith("brief-")))) as Record<string,string>;
 const parsed=input.safeParse(fields);if(!parsed.success)return{status:"invalid",fields,fieldErrors:z.flattenError(parsed.error).fieldErrors};
 const choices=[...form.entries()].filter(([key,value])=>key.startsWith("choice-")&&value!=="");
 const optionId=/^[a-z0-9-]{1,32}$/;
 if(choices.length>12||choices.some(([key,value])=>!optionId.test(key.slice(7))||typeof value!=="string"||!optionId.test(value)))return{status:"invalid",fields};
 const gameChoices=Object.fromEntries(choices.map(([key,value])=>[key.slice(7),String(value)]));
 if(Object.keys(gameChoices).length!==choices.length)return{status:"invalid",fields};
 const description=form.get("description")??"";
 if(typeof description!=="string"||description.length>500)
   return {status:"invalid_description",fields,fieldErrors:{description:["invalid"]}};
 const brief=briefSchema(parsed.data.target_sport_id).safeParse(briefFromForm(form));
 if(!brief.success)return{status:"invalid_brief",fields,fieldErrors:z.flattenError(brief.error).fieldErrors};
 const source=z.uuid().nullable().safeParse(form.get("source_intent")||null);
 if(!source.success)return{status:"invalid_intent",fields};
 const publication=form.has("group_occurrence_id")?readGroupPublicationForm(form):null;
 if(publication&&!publication.success)return{status:"stale_group_occurrence",fields};
 const {data:{user}}=await client.auth.getUser();
 if(!user)redirect("/login?next="+encodeURIComponent("/games/new"+(publication?.success?"?occurrence="+publication.data.occurrence:"")));
 const basics = {game_choices:gameChoices,game_description:description,source_intent:source.data};
 const byPosition = form.get("recruitment_by_position") === "on";
 const counts = footballPositions.safeParse({goalkeeper: form.get("goalkeepers"), outfield: form.get("outfield_players")});
 if (byPosition && (parsed.data.target_sport_id !== "football" || "position" in gameChoices))
   return {status:"invalid_positions",fields};
 if (byPosition && !counts.success) {
   const fieldErrors = z.flattenError(counts.error).fieldErrors;
   return {status:"invalid_positions",fields,fieldErrors:Object.keys(fieldErrors).length ? fieldErrors : {slots:["invalid"]}};
 }
 const aa=await aaEnabled();
 const useSessionLocations=aa&&await sessionLocationsEnabled();
 const needsRunningPlan=useSessionLocations&&parsed.data.target_sport_id==="running";
 const running=needsRunningPlan?runningFromForm(form):null;
 const runningFormat=needsRunningPlan?runFormat.safeParse(form.get("running_format")):null;
 const needsCyclingPlan=useSessionLocations&&parsed.data.target_sport_id==="cycling";
 const cycling=needsCyclingPlan?cyclingFromForm(form):null;
 const cyclingFormat=needsCyclingPlan?rideFormat.safeParse(form.get("ride_format")):null;
 const needsPoolPlan=useSessionLocations&&parsed.data.target_sport_id==="swimming";
 const swimming=needsPoolPlan?swimmingPoolFromForm(form):null;
 const swimmingFormat=needsPoolPlan?poolStroke.safeParse(form.get("pool_format")):null;
 let domain:SportAssessment|null=null;
 if(needsRunningPlan){
  if(!running?.success||!runningFormat?.success
    ||!runningMatchesPreset(running.data,runningFormat.data,String(form.get("session_preset_id")??""))
    ||!briefSchema("running").safeParse({...brief.data,running:running.data}).success)
   return {status:"invalid_running",fields,fieldErrors:{running_goal:["invalid"]}};
  domain=runningAssessment(running.data,runningFormat.data);
 }else if(needsCyclingPlan){
  if(!cycling?.success||!cyclingFormat?.success||!cyclingMatchesFormat(cycling.data,cyclingFormat.data)
    ||cycling.data.program!==form.get("session_preset_id")||!briefSchema("cycling").safeParse({...brief.data,cycling:cycling.data}).success)
   return {status:"invalid_cycling",fields,fieldErrors:{ride_distance:["invalid"]}};
  domain=cyclingAssessment(cycling.data,cyclingFormat.data);
 }else if(needsPoolPlan){
  if(!swimming?.success||!swimmingFormat?.success||swimming.data.program!==form.get("session_preset_id")
    ||!briefSchema("swimming").safeParse({...brief.data,swimming:swimming.data}).success)
   return {status:"invalid_swimming",fields,fieldErrors:{pool_length_kind:["invalid"]}};
  domain=swimmingAssessment(swimming.data,swimmingFormat.data);
 }else if(aa){
  const raw=form.get("game_domain");
  if(typeof raw!=="string"||raw.length>6000)return {status:"invalid",fields,fieldErrors:{game_domain:["invalid"]}};
  try{domain=parseAssessment(JSON.parse(raw),parsed.data.target_sport_id);}catch{}
  if(!domain)return {status:"invalid",fields,fieldErrors:{game_domain:["invalid"]}};
 }
 const location=useSessionLocations
  ? publication?.success && form.has("group_location") ? readGroupPublicationLocation(form) : parseSessionLocationForm(form)
  : null;
 if(location?.success===false||useSessionLocations&&!location)return {status:"invalid_location",fields,fieldErrors:{location_kind:["invalid"]}};
 if(!location&&!parsed.data.target_venue_id)return {status:"invalid",fields,fieldErrors:{target_venue_id:["invalid"]}};
 const {target_venue_id,...sessionInput}=parsed.data;
 if (byPosition && counts.success) {
   sessionInput.slots = counts.data.goalkeeper + counts.data.outfield;
 }
 const wantedPositions={
  goalkeepers:byPosition&&counts.success?counts.data.goalkeeper:null,
  outfield_players:byPosition&&counts.success?counts.data.outfield:null,
 };
 const capacity = location?.success ? capacityFromForm(form) : null;
 const offlineGuests = capacity ? initialGuestPositions(form,byPosition) : null;
 if(capacity&&(!capacity.success||!offlineGuests
   || sessionInput.slots+offlineGuests.length+Number(capacity.data.hostPlays)>capacity.data.participantLimit))
   return {status:"invalid_capacity",fields,fieldErrors:{participant_limit:["invalid"]}};
 const isBadminton = useSessionLocations && usesBadmintonPlan(sessionInput.target_sport_id);
 const badminton = isBadminton ? badmintonFromForm(form,domain?.formatId) : null;
 if(isBadminton&&(!badminton||!domain||!capacity?.success||capacity.data.simultaneous>simultaneousCourtLimit(badminton.courts.length,domain.formatId)))
   return {status:"invalid_badminton",fields,fieldErrors:{badminton_court_count:["invalid"]}};
 const isPickleball = useSessionLocations && usesPickleballPlan(sessionInput.target_sport_id);
 const pickleball = isPickleball ? pickleballFromForm(form,domain?.formatId) : null;
 if(isPickleball&&(!pickleball||!domain||!capacity?.success||capacity.data.simultaneous>simultaneousCourtLimit(pickleball.courts.length,domain.formatId)))
   return {status:"invalid_pickleball",fields,fieldErrors:{pickleball_court_count:["invalid"]}};
 if(!pickleballAllowsGuests(pickleball)&&offlineGuests?.length)
   return {status:"invalid_capacity",fields,fieldErrors:{participant_limit:["invalid"]}};
 const rawPreset = location?.success ? form.get("session_preset_id") : null;
 const preset = rawPreset ? sessionGamePreset(sessionInput.target_sport_id,rawPreset) : null;
 const gameName = preset ? z.string().trim().min(3).max(96).safeParse(form.get("game_name")) : null;
 if(rawPreset&&(!preset||!gameName?.success))return {status:"invalid_preset",fields,fieldErrors:{game_name:["invalid"]}};
 const isTennis = useSessionLocations && usesTennisPlan(sessionInput.target_sport_id);
 const tennis = isTennis && domain ? tennisFromForm(form,domain.formatId,preset?.id==="fill-fourth") : null;
 if(isTennis&&(!tennis||!domain||!capacity?.success||capacity.data.simultaneous>simultaneousCourtLimit(tennis.courts.length,domain.formatId)))
   return {status:"invalid_tennis",fields,fieldErrors:{tennis_court_count:["invalid"]}};
 if(tennis&&!brief.data.duration)return {status:"invalid_brief",fields,fieldErrors:{duration:["required"]}};
 if(tennis&&capacity?.success&&offlineGuests&&!tennisV5CapacityMatches(tennis,sessionInput.slots,capacity.data,offlineGuests.length)){
   const field = offlineGuests.length+Number(capacity.data.hostPlays)!==3 ? "guest_count"
     : capacity.data.participantLimit!==4 ? "participant_limit" : "simultaneous";
   return {status:"invalid_tennis_slots",fields,fieldErrors:{[field]:["invalid"]}};
 }
 const isBasketball=useSessionLocations&&usesBasketballPlan(sessionInput.target_sport_id);
 const basketball=isBasketball&&domain?basketballFromForm(form,domain.formatId):null;
 if(isBasketball&&(!basketball||!capacity?.success||!domain||brief.data.booking
   ||!basketballCapacityMatches(basketball,domain.formatId,capacity.data.simultaneous)))
   return {status:"invalid_basketball",fields,fieldErrors:{basketball_court_count:["invalid"]}};
 const needsBilliards=useSessionLocations&&sessionInput.target_sport_id==="billiards";
 const parsedBilliards=needsBilliards&&domain?billiardsFromForm(form,domain.disciplineId):null;
 const billiards=parsedBilliards?.success?parsedBilliards.data:null;
 if(needsBilliards){
  if(!billiards||!capacity?.success||!offlineGuests||!billiardsCapacityMatches(billiards,capacity.data,sessionInput.slots,offlineGuests.length))
   return {status:"invalid_billiards",fields,fieldErrors:{billiards_court_count:["invalid"]}};
  if(!billiardsAssessmentMatches(billiards,domain))return {status:"billiards_average",fields,fieldErrors:{averageContext:["required"]}};
  if(billiards.target===null&&brief.data.duration===undefined)return {status:"billiards_duration",fields,fieldErrors:{duration:["required"]}};
 }
 const options={...basics,game_brief:{...brief.data,...(badminton?{badminton}:{}),...(pickleball?{pickleball}:{}),...(tennis?{tennis}:{}),...(basketball?{basketball}:{}),...(billiards?{billiards}:{}),
   ...(running?.success?{running:running.data}:{}),...(cycling?.success?{cycling:cycling.data}:{}),...(swimming?.success?{swimming:swimming.data}:{})}};
 const session = location?.success&&capacity?.success&&offlineGuests
   ?{...sessionInput,...options,...wantedPositions,target_country:discoveryCountryCode(),
     location:location.data,game_domain:domain,capacity:capacity.data,offline_guests:offlineGuests}
   :null;
 if(publication&&(!session||!preset||!gameName?.success||source.data!==null))return{status:"stale_group_occurrence",fields};
 const result = publication?.success&&session&&preset&&gameName?.success
   ?await client.rpc("sportmap_publish_group_session",{...session,...publication.data,preset:preset.id,preset_version:sessionPresetVersion,game_name:gameName.data})
   :session
   ?preset&&gameName?.success
     ?await client.rpc("sportmap_create_preset_session",{...session,preset:preset.id,preset_version:sessionPresetVersion,game_name:gameName.data})
     :await client.rpc("sportmap_create_session_v2",session)
   :aa
   ?await client.rpc("sportmap_create_game_v3",{...sessionInput,target_venue_id,...options,game_domain:domain,...wantedPositions})
   :byPosition && counts.success
   ? await client.rpc("sportmap_create_football_recruitment", {
       request_id: parsed.data.request_id, target_venue_id,
       local_start: parsed.data.local_start, game_level: parsed.data.game_level, ...options,
       goalkeepers: counts.data.goalkeeper, outfield_players: counts.data.outfield,
     })
   : await client.rpc("sportmap_create_game_v2",{...parsed.data,...options});
 if(!result.error&&result.data==="created"){
  revalidatePath("/");
  revalidatePath("/my-games");
  if(source.data)revalidatePath("/intents");
  if(publication?.success)revalidatePath("/groups");
  redirect("/games/game-"+parsed.data.request_id+"?created=1");
 }
 if(!result.error&&(result.data==="stale_group_occurrence"||result.data==="group_entries_need_review"))return{status:result.data,fields};
 if(!result.error&&result.data==="invalid_preset")return{status:"invalid_preset",fields,fieldErrors:{game_name:["invalid"]}};
 if(!result.error&&result.data==="invalid_capacity")return{status:"invalid_capacity",fields,fieldErrors:{participant_limit:["invalid"]}};
 if (!result.error && result.data === "invalid_positions") return {status:"invalid_positions",fields,fieldErrors:{slots:["invalid"]}};
 if (!result.error && result.data === "invalid_badminton") return {status:"invalid_badminton",fields,fieldErrors:{badminton_court_count:["invalid"]}};
 if (!result.error && result.data === "invalid_pickleball") return {status:"invalid_pickleball",fields,fieldErrors:{pickleball_court_count:["invalid"]}};
 if (!result.error && result.data === "invalid_tennis") return {status:"invalid_tennis",fields,fieldErrors:{tennis_court_count:["invalid"]}};
 if(!result.error&&result.data==="invalid_tennis_slots")return{status:"invalid_tennis_slots",fields,fieldErrors:{participant_limit:["invalid"]}};
 if(!result.error&&result.data==="invalid_basketball")return{status:"invalid_basketball",fields,fieldErrors:{basketball_court_count:["invalid"]}};
 if(!result.error&&result.data==="invalid_billiards")return{status:"invalid_billiards",fields,fieldErrors:{billiards_court_count:["invalid"]}};
 if(!result.error&&result.data==="incompatible_billiards_table")return{status:"incompatible_billiards_table",fields,fieldErrors:{target_venue_id:["invalid"]}};
 if(!result.error&&result.data==="invalid_running")return{status:"invalid_running",fields,fieldErrors:{running_goal:["invalid"]}};
 if(!result.error&&result.data==="invalid_cycling")return{status:"invalid_cycling",fields,fieldErrors:{ride_distance:["invalid"]}};
 if(!result.error&&result.data==="invalid_swimming")return{status:"invalid_swimming",fields,fieldErrors:{pool_length_kind:["invalid"]}};
 if(!result.error&&result.data==="invalid_location")return{status:"invalid_location",fields,fieldErrors:{location_kind:["invalid"]}};
 if (!result.error && result.data === "invalid" && (!location || location.data.kind==="catalog")) {
   // The RPC stays authoritative. Diagnose only errors the current public catalog can explain.
   const submitted = byPosition && counts.success
     ? {...parsed.data, slots: counts.data.goalkeeper + counts.data.outfield}
     : parsed.data;
   const fieldErrors = await readGameCreationErrors(submitted, gameChoices).catch(() => undefined);
   return {status: byPosition && !fieldErrors ? "invalid_positions" : "invalid", fields, fieldErrors};
 }
 if (!result.error && result.data === "invalid_description")
   return {status:"invalid_description",fields,fieldErrors:{description:["invalid"]}};
 const status=z.enum(["invalid","forbidden","limit","invalid_brief","invalid_intent"]).safeParse(result.data);
 return{status:!result.error&&status.success?status.data:"error",fields};
}
