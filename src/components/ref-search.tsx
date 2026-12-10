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
          placeholder="Reference number, e.g. JU-1A2B3C"
          aria-label="Reference number"
        />
        <button className="btn-gold shrink-0">
          <SearchIcon /> Find part
        </button>
      </form>
      <p className="mt-1.5 text-xs text-steel">The reference number is on every part page, next to &ldquo;Ref&rdquo;.</p>
    </div>
  );
}
