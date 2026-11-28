import { PendingButton } from "@/app/pending-button";
import { sessionExpenseVi as copy } from "@/i18n/session-expense-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { ExpenseForm } from "./form";
import type { ExpenseSheet } from "./contract";

type ExpenseItem = ExpenseSheet["items"][number];
type Share = ExpenseItem["shares"][number];
const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

function ExpenseTermsFields({ people, item }: { people: ExpenseSheet["people"]; item?: ExpenseItem }) {
  const selected = new Set(item?.shares.map(share => share.key));
  return <>
    <label className="grid gap-1 text-sm font-semibold">{copy.label}
      <input name="label" className={field} minLength={2} maxLength={100} required defaultValue={item?.label} placeholder={copy.labelExample} />
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.total}
      <input name="total" type="number" min={1} max={2147483647} step={1} className={field} required defaultValue={item?.total ?? undefined} />
    </label>
    <fieldset className="grid gap-1 sm:grid-cols-2">
      <legend className="text-sm font-semibold">{copy.members}</legend>
      <p className="text-xs text-slate-600 sm:col-span-2">{copy.split}</p>
      {people.map(person => <label className="min-h-11 flex items-center gap-2 break-words text-sm" key={person.key}>
        <input type="checkbox" name="people" value={person.key} defaultChecked={!item || selected.has(person.key)} />{person.label}
      </label>)}
    </fieldset>
    <PendingButton className="primary-button justify-self-start">{copy.save}</PendingButton>
  </>;
}

function ExpenseResponse({ gameId, item, share }: { gameId: string; item: ExpenseItem; share: Share }) {
  return <details className="pt-1">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.reply}</summary>
    <ExpenseForm gameId={gameId} itemId={item.id} requestId={crypto.randomUUID()} version={item.version} operation="respond">
      <label className="grid gap-1 text-sm">{copy.note}
        <textarea name="note" className={field} rows={2} maxLength={240} defaultValue={share.note ?? ""} />
      </label>
      <div className="flex flex-wrap gap-2">
        <PendingButton name="reaction" value="accepted" className="filter-button">{copy.confirm}</PendingButton>
        <PendingButton name="reaction" value="disputed" className="filter-button">{copy.dispute}</PendingButton>
      </div>
    </ExpenseForm>
  </details>;
}

export function SessionExpenseSheet({ gameId, sheet }: { gameId: string; sheet: ExpenseSheet }) {
  const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: sheet.currency, maximumFractionDigits: 0 });
  const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: sheet.timeZone });
  const activeItems = sheet.items.filter(item => !item.voidReason);
  const grandTotal = activeItems.reduce((sum, item) => sum + (item.total ?? 0), 0);
  return <>
    {activeItems.length > 0 && <div className="sm-match-hero mt-4">
      <div className="sm-match-stats">
        <div className="sm-match-stat" data-tone="a">
          <span className="sm-match-stat-label">{redesignVi.matchDay.expenseTotal}</span>
          <span className="sm-match-stat-value">{money.format(grandTotal)}</span>
        </div>
        <div className="sm-match-stat">
          <span className="sm-match-stat-label">{redesignVi.matchDay.expenseItems(activeItems.length)}</span>
          <span className="sm-match-stat-value">{activeItems.length}</span>
        </div>
      </div>
    </div>}
    {sheet.canAdd && <details className="sm-create-accordion my-4">
      <summary className="sm-create-accordion-summary font-semibold text-slate-900">{copy.new}</summary>
      <div className="sm-create-accordion-body">
      <ExpenseForm gameId={gameId} itemId={crypto.randomUUID()} version={0} requestId={crypto.randomUUID()} operation="save">
        <ExpenseTermsFields people={sheet.people} />
      </ExpenseForm>
      </div>
    </details>}
    {sheet.items.length === 0 && <p className="mt-4 text-sm text-slate-600">{copy.empty}</p>}
    <ul className="mt-4 grid gap-3">
      {sheet.items.map(item => <li key={item.id} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3" id={"expense-" + item.id}>
        <h2 className="font-bold">{item.label}{item.total !== null && " · " + money.format(item.total)}</h2>
        {item.voidReason && <p className="text-sm font-semibold text-amber-800">{copy.voided} · {item.voidReason}</p>}
        {item.shares.length === 0 && <p className="text-sm">{copy.removed}</p>}
        <ul className="grid gap-3">
          {item.shares.map(share => <li key={share.key ?? "own"} className="border-t border-slate-200 py-2 text-sm">
            <h3 className="font-semibold">{share.label ?? copy.ownShare} · {money.format(share.amount)}</h3>
            {share.recorded > 0 && <p>{copy.recorded} · {money.format(share.recorded)}</p>}
            {share.recorded > share.amount && <p className="text-amber-800">{copy.mismatch}</p>}
            {share.reaction && <p className="font-semibold">{copy[share.reaction]}</p>}
            {share.note && <p className="whitespace-pre-wrap break-words">{share.note}</p>}
            {!item.voidReason && (share.key
              ? <details className="pt-1">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.mark}</summary>
                <ExpenseForm gameId={gameId} itemId={item.id} requestId={crypto.randomUUID()} version={item.version} operation="external">
                  <input type="hidden" name="person" value={share.key} />
                  <label className="grid gap-1">{copy.recordedInput}
                    <input className={field} type="number" name="amount" min={0} max={share.amount} defaultValue={share.recorded} required />
                  </label>
                  <PendingButton className="filter-button justify-self-start">{copy.mark}</PendingButton>
                </ExpenseForm>
              </details>
              : !sheet.host && <ExpenseResponse gameId={gameId} item={item} share={share} />)}
          </li>)}
        </ul>
        {sheet.host && !item.voidReason && <>
          <details className="border-t border-slate-200">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.edit}</summary>
            <ExpenseForm gameId={gameId} itemId={item.id} requestId={crypto.randomUUID()} version={item.version} operation="save">
              <ExpenseTermsFields item={item} people={sheet.people} />
            </ExpenseForm>
          </details>
          <details className="border-t border-slate-200">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.void}</summary>
            <ExpenseForm gameId={gameId} itemId={item.id} requestId={crypto.randomUUID()} version={item.version} operation="void">
              <label className="grid gap-1 text-sm">{copy.reason}
                <input className={field} name="reason" minLength={3} maxLength={160} required />
              </label>
              <PendingButton className="filter-button justify-self-start">{copy.void}</PendingButton>
            </ExpenseForm>
          </details>
        </>}
        {item.history.length > 0 && <details className="border-t border-slate-200">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.history}</summary>
          <ul className="grid gap-1 text-sm">
            {item.history.map(prior => <li key={prior.version}>
              <time dateTime={prior.changedAt}>{date.format(new Date(prior.changedAt))}</time> · {prior.label}
              {(prior.total ?? prior.amount) !== null && " · " + money.format(prior.total ?? prior.amount ?? 0)}
            </li>)}
          </ul>
        </details>}
      </li>)}
    </ul>
  </>;
}
