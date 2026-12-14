/** Site search: a VIN, a Stock No. (JU-…), an engine/transmission code or plain words. Handled by /search. */
export function HeaderSearch({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <form action="/search" method="get" role="search" className={`${className} items-center overflow-hidden rounded-xl border-2 border-ink/90 bg-white focus-within:border-gold`}>
      <svg viewBox="0 0 24 24" className="ml-3.5 size-[18px] shrink-0 text-steel" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        name="q"
        required
        minLength={2}
        aria-label="Search by VIN, Stock No., part or engine code"
        placeholder={compact ? "VIN, Stock No. or part" : "VIN, Stock No., part or engine code (e.g. 5.3 Vortec)"}
        className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[14.5px] outline-none placeholder:text-steel/75"
      />
      <button type="submit" className="h-11 shrink-0 bg-ink px-4 text-[14px] font-bold text-white transition hover:bg-gold sm:px-5">
        Find my part
      </button>
    </form>
  );
}
