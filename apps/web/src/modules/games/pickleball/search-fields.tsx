import { pickleballV5Vi as copy } from "@/i18n/pickleball-v5-vi";
import { parseDuprMilli, pickleballProgram, pickleballRatingTypes } from "./plan";
import { pickleballSearchFilter, type PickleballSearchFilter } from "./search";

export function PickleballSearchFields({ value, rating, onChange }: {
  value?: PickleballSearchFilter;
  rating: string;
  onChange: (filter: PickleballSearchFilter | undefined, rating: string) => void;
}) {
  const set = (filter: PickleballSearchFilter, input = rating) => {
    const next = filter.ratingType || filter.program || filter.acceptsNr
      ? { ...filter, playerRating: filter.ratingType && input.trim() ? parseDuprMilli(input) : undefined }
      : undefined;
    onChange(next, input);
  };
  return <details open={value ? true : undefined}>
    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.sessionFilters}</summary>
    <div className="grid gap-3">
      <label className="field-label">{copy.program}
        <select value={value?.program ?? ""} onChange={event => set({ ...value,
          program: pickleballProgram.find(program => program === event.target.value) })}>
          <option value="">{copy.anyProgram}</option>
          {pickleballProgram.map(program => <option key={program} value={program}>{copy.programs[program]}</option>)}
        </select>
      </label>
      <label className="field-label">{copy.ratingType}
        <select value={value?.ratingType ?? ""} onChange={event => set({ ...value,
          ratingType: pickleballRatingTypes.find(type => type === event.target.value) }, "")}>
          <option value="">{copy.anyRatingType}</option>
          {pickleballRatingTypes.map(type => <option key={type} value={type}>{copy.ratingTypes[type]}</option>)}
        </select>
      </label>
      {value?.ratingType && <label className="field-label">{copy.declaredValue}
        <input type="text" inputMode="decimal" maxLength={5} value={rating}
          aria-invalid={!pickleballSearchFilter.safeParse(value).success}
          onChange={event => set(value, event.target.value)} />
      </label>}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={value?.acceptsNr === true}
          onChange={event => set({ ...value, acceptsNr: event.target.checked ? true : undefined })} />{copy.nrOnly}
      </label>
    </div>
  </details>;
}
