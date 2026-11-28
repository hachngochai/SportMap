import {PageContainer,PageHeader} from "@/modules/ui/page";
import { coreVi, sessionEmailVi } from "@/i18n/core-vi";
import { coreFeaturesEnabled } from "@/config/features";
import { createAuthClient, getSessionUser, readSessionBoundary } from "@/modules/auth/server";
import { sessionEmailEnabled } from "@/config/session-email";
import { saveNotificationPreferences, saveSessionEmailPreference } from "@/modules/notifications/core-actions";
import { Bell, Mail, MessageSquareHeart, Monitor, Moon, Sparkles, Sun } from "lucide-react";
import { accountVi as copy } from "@/i18n/account-vi";
import { saveTheme } from "@/modules/preferences/actions";
import { readAppearance, readTheme, readV6Preferences } from "@/modules/preferences/server";
import { v6Capabilities } from "@/config/v6";
import { AppearanceControls } from "@/modules/preferences/appearance-controls";
import { themes } from "@/modules/preferences/theme";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import {v6Vi} from "@/i18n/v6-vi";
import {updateRecommendationSettings} from "@/modules/recommendations/actions";
import Link from "next/link";
import {FeedbackTrigger} from "@/modules/feedback/trigger";
import {feedbackVi} from "@/i18n/feedback-vi";
import {goals} from "@/modules/preferences/appearance";

const icons = { light: Sun, dark: Moon, system: Monitor };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; notices?: string; email?: string; recommendations?:string }> }) {
  const [theme, { saved, notices, email, recommendations }, user, capability, appearance, boundary, personal, hasCoreFlag, hasEmailFlag] = await Promise.all([
    readTheme(), searchParams, getSessionUser(), v6Capabilities(), readAppearance(), readSessionBoundary(),
    readV6Preferences(),
    process.env.DISCOVERY_SOURCE === "database" ? coreFeaturesEnabled() : Promise.resolve(false),
    process.env.DISCOVERY_SOURCE === "database" ? sessionEmailEnabled() : Promise.resolve(false),
  ]);
  const hasCore = !!user && hasCoreFlag;
  const hasEmail = !!user && hasEmailFlag;
  const client = hasCore || hasEmail ? await createAuthClient() : null;
  const [result, emailPreferences] = await Promise.all([
    hasCore ? client?.rpc("sportmap_my_notification_preferences") : null,
    hasEmail ? client?.rpc("sportmap_session_email_preference") : null,
  ]);
  if (result?.error || emailPreferences?.error) throw new Error("Unable to load notification preferences.");
  const preferences = result?.data as { reminders: boolean; messages: boolean } | null;

  return (
    <PageContainer>
      <PageBackButton href={user ? "/account" : "/"} label={user ? copy.account : productVi.explore} />
      <PageHeader title={copy.settings} description={copy.settingsIntro}/>

      <div className="sm-settings-grid">
      {capability.enabled ? <AppearanceControls key={boundary}
        value={appearance.value} revision={appearance.revision} boundary={boundary ?? null}/> :
      <form action={saveTheme} className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <fieldset aria-describedby="appearance-help">
          <legend className="text-lg font-bold">{copy.appearance}</legend>
          <p id="appearance-help" className="mt-1 text-sm text-slate-600">{copy.appearanceHelp}</p>
          <div className="mt-4 grid gap-2">
            {themes.map((option) => {
              const Icon = icons[option];
              return (
                <label key={option} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 has-checked:border-emerald-700 has-checked:bg-emerald-50">
                  <input type="radio" name="theme" value={option} defaultChecked={theme === option} className="size-4 shrink-0" />
                  <Icon size={18} aria-hidden="true" className="shrink-0 text-emerald-800" />
                  <span>
                    <span className="block text-sm font-semibold">{copy.themes[option].label}</span>
                    <span className="block text-xs text-slate-600">{copy.themes[option].help}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className="primary-button">{copy.save}</button>
          {saved === "1" && <p role="status" className="text-sm text-emerald-800">{copy.saved}</p>}
        </div>
      </form>}
      {personal && <form id="recommendations" className="v6-panel mt-5 grid gap-3"
        action={updateRecommendationSettings.bind(null,boundary??null)}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles size={19} aria-hidden="true" className="text-emerald-700"/>{v6Vi.recommendations.prefer}</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="personalize" defaultChecked={personal.personalize}/>{v6Vi.recommendations.prefer}
        </label>
        <Link href="/account/edit" prefetch={false} className="sm-action-link justify-self-start">{v6Vi.recommendations.editProfile}</Link>
        <label className="field-label">{v6Vi.onboarding.goal}
          <select name="rec_goal" defaultValue={personal.goal??""}>
            <option value="">{v6Vi.onboarding.none}</option>
            {goals.map(goal=><option value={goal} key={goal}>{v6Vi.onboarding.goals[goal]}</option>)}
          </select>
        </label>
        {personal.lessSports.length>0&&<label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="clear_less"/>{v6Vi.recommendations.clearLess}
        </label>}
        <button className="primary-button justify-self-start">{v6Vi.save}</button>
        {recommendations && <p role={recommendations==="saved"?"status":"alert"} className="text-sm">
          {recommendations==="saved"?v6Vi.saved:v6Vi.network}
        </p>}
      </form>}
      {preferences && <form action={saveNotificationPreferences} className="v6-panel mt-5 grid gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Bell size={19} aria-hidden="true" className="text-emerald-700"/>{coreVi.notificationSettings}</h2>
        <p className="text-sm text-slate-600">{coreVi.noticesIntro}</p>
        <label className="flex gap-2 text-sm"><input type="checkbox" name="reminders" defaultChecked={preferences.reminders} />{coreVi.reminders}</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" name="messages" defaultChecked={preferences.messages} />{coreVi.messageNotices}</label>
        <button className="primary-button justify-self-start">{coreVi.save}</button>
        {notices && <p role={notices === "saved" ? "status" : "alert"} className="text-sm">{notices === "saved" ? coreVi.saved : coreVi.failed}</p>}
      </form>}
      {typeof emailPreferences?.data === "boolean" && <form action={saveSessionEmailPreference}
        className="v6-panel mt-5 grid gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Mail size={19} aria-hidden="true" className="text-emerald-700"/>{sessionEmailVi.label}</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="session_email" defaultChecked={emailPreferences.data} />
          {sessionEmailVi.optIn}
        </label>
        <button className="primary-button justify-self-start">{coreVi.save}</button>
        {email && <p role={email === "saved" ? "status" : "alert"} className="text-sm">
          {email === "saved" ? sessionEmailVi.saved : sessionEmailVi.failed}
        </p>}
      </form>}
      {capability.feedback&&<section className="v6-panel mt-5 grid gap-3" aria-label={feedbackVi.title}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><MessageSquareHeart size={19} aria-hidden="true" className="text-emerald-700"/>{feedbackVi.heading}</h2>
        <p className="text-sm text-slate-600">{user ? feedbackVi.member : feedbackVi.guest}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <FeedbackTrigger />
          {user&&<Link href="/feedback" prefetch={false} className="sm-action-link">{feedbackVi.history}</Link>}
        </div>
      </section>}
      </div>
    </PageContainer>
  );
}
