import { ChatIcon } from "./icons";
import { smsWithBody } from "@/lib/business";

/** "Don't know your engine code? Send the VIN." One-line VIN lookup (handled by /search). */
export function VinBar() {
  return (
    <section className="bg-sky">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-4 px-4 py-6 md:px-6">
        <div className="min-w-0">
          <div className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-gold-dark">VIN-matched · free · about 10 minutes</div>
          <div className="headline text-[26px] leading-tight sm:text-[30px]">
            Don&apos;t know your engine code? <span className="text-gold-dark">Send the VIN.</span>
          </div>
        </div>
        <form action="/search" method="get" className="flex min-w-[min(100%,420px)] flex-1 overflow-hidden rounded-xl border-2 border-ink bg-white focus-within:border-gold">
          <input
            name="q"
            required
            minLength={11}
            maxLength={17}
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="17-digit VIN (or 2012 Ford F-150 5.0L)"
            aria-label="Your VIN"
            className="h-12 min-w-0 flex-1 px-4 font-mono text-[15px] uppercase tracking-wider outline-none placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-steel/70"
          />
          <button className="shrink-0 bg-ink px-5 text-[14px] font-bold text-white transition hover:bg-gold">Find my part →</button>
        </form>
        <a href={smsWithBody("Hi, I need a part. My VIN is: ")} className="flex items-center gap-2 text-[14px] font-bold text-ink hover:text-gold-dark">
          <ChatIcon className="size-4 text-gold-dark" /> or text it to us
        </a>
      </div>
    </section>
  );
}
