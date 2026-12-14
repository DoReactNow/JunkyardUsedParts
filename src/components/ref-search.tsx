import { SearchIcon } from "./icons";

/** A plain GET form to /ref, so it works without JavaScript. */
export function RefSearch({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <div>
      <form action="/ref" className="flex gap-2">
        <input
          name="q"
          defaultValue={defaultValue}
          required
          maxLength={120}
          autoComplete="off"
          spellCheck={false}
          className="field font-mono uppercase placeholder:font-sans placeholder:normal-case"
          placeholder="Stock No., e.g. JU-1A2B3C"
          aria-label="Stock No."
        />
        <button className="btn-gold shrink-0">
          <SearchIcon /> Find part
        </button>
      </form>
      <p className="mt-1.5 text-xs text-steel">The Stock No. is on every listing, under the title.</p>
    </div>
  );
}
