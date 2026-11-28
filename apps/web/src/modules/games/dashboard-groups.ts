type Row={status:string;starts_at:string};
const actionable = new Set(["offered","needs_reconfirmation","schedule_changed"]);
const active = new Set(["pending","confirmed","waitlisted"]);
export function dashboardGroups<T extends Row>(rows:T[],now:number) {
 const future=(row:T)=>Date.parse(row.starts_at)>now;
 return {
  action:rows.filter(row=>future(row)&&actionable.has(row.status)),
  upcoming:rows.filter(row=>future(row)&&active.has(row.status)),
  history:rows.filter(row=>!future(row)||(!actionable.has(row.status)&&!active.has(row.status))),
 };
}
