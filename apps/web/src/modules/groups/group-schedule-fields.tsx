import { groupsVi as copy } from "@/i18n/groups-vi";

export function GroupScheduleFields() {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
    <label className="field-label min-w-0">{copy.day}
      <select name="day">{copy.weekdays.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select>
    </label>
    <label className="field-label min-w-0">{copy.time}<input type="time" name="time" required /></label>
    <label className="field-label min-w-0">{copy.seats}<input type="number" name="seats" min={2} max={50} required /></label>
  </div>;
}
