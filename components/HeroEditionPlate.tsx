interface HeroEditionPlateProps {
  editionDate: string;
  leadPositionLabel: string;
  sourceCount: number;
  wireTotal: number;
  researchCount: number;
  caption: string;
}

/**
 * Bespoke editorial lead plate combining Main.dc.html's 16:9 plum-tinted slot
 * with Swiss technical registration marks and meridian vector geometry.
 * Displays only verified edition telemetry — never scraped publisher images.
 */
export function HeroEditionPlate({
  editionDate,
  leadPositionLabel,
  sourceCount,
  wireTotal,
  researchCount,
  caption,
}: HeroEditionPlateProps) {
  return (
    <figure className="hero-plate mb-6">
      <div className="relative aspect-[16/9] w-full overflow-hidden border border-[var(--rule)] bg-[var(--tint)] p-4 sm:p-6">
        {/* Swiss corner registration crosshairs */}
        <span
          aria-hidden="true"
          className="font-mono-label pointer-events-none absolute top-2.5 left-3 text-sm leading-none text-[var(--accent)]"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-label pointer-events-none absolute top-2.5 right-3 text-sm leading-none text-[var(--accent)]"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-label pointer-events-none absolute bottom-2.5 left-3 text-sm leading-none text-[var(--accent)]"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-label pointer-events-none absolute right-3 bottom-2.5 text-sm leading-none text-[var(--accent)]"
        >
          +
        </span>

        <div className="grid h-full grid-cols-[1fr_auto] items-stretch gap-4 sm:gap-8">
          {/* Left editorial plate metadata & meridian schematic */}
          <div className="flex flex-col justify-between py-2 pl-2 sm:pl-3">
            <div className="space-y-1">
              <p className="font-mono-label hero-plate-mark tracking-[0.14em] text-[var(--accent)] uppercase">
                {leadPositionLabel} · EDITION PLATE
              </p>
              <p className="font-mono-label text-[11px] tracking-[0.08em] text-[var(--muted)] sm:text-xs">
                {editionDate} · IST
              </p>
            </div>

            <div className="my-auto py-2">
              <div className="h-[2px] w-14 bg-[var(--accent)] sm:w-20" />
              <p className="mt-2 font-serif text-base leading-snug text-[var(--ink)] sm:text-xl">
                Independent daily briefing
              </p>
              <p className="hidden text-xs text-[var(--muted)] sm:mt-1 sm:block">
                Verified sources · Human-approved summary · Zero full-text scraping
              </p>
            </div>

            {/* Bottom telemetry readout */}
            <dl className="font-mono-label flex flex-wrap gap-x-5 gap-y-1 text-[11px] tracking-[0.06em] text-[var(--ink)] sm:text-xs">
              <div>
                <dt className="inline text-[var(--muted)]">SOURCES </dt>
                <dd className="inline font-medium">
                  [{String(sourceCount).padStart(2, "0")}]
                </dd>
              </div>
              <div>
                <dt className="inline text-[var(--muted)]">WIRE </dt>
                <dd className="inline font-medium">
                  [{String(wireTotal).padStart(2, "0")}]
                </dd>
              </div>
              <div className="hidden sm:block">
                <dt className="inline text-[var(--muted)]">PAPERS </dt>
                <dd className="inline font-medium">
                  [{String(researchCount).padStart(2, "0")}]
                </dd>
              </div>
            </dl>
          </div>

          {/* Right vector meridian & barcode geometric emblem (inspired by 51932201947707666.jpg) */}
          <div className="flex flex-col items-center justify-center pr-2 sm:pr-4">
            <svg
              aria-hidden="true"
              viewBox="0 0 140 140"
              className="h-24 w-24 text-[var(--accent)] sm:h-36 sm:w-36"
              fill="none"
            >
              <circle cx="70" cy="70" r="54" stroke="currentColor" strokeWidth="1.25" />
              <ellipse cx="70" cy="70" rx="28" ry="54" stroke="currentColor" strokeWidth="1" />
              <ellipse cx="70" cy="70" rx="54" ry="22" stroke="currentColor" strokeWidth="1" />
              <line x1="16" y1="70" x2="124" y2="70" stroke="currentColor" strokeWidth="1" />
              <line x1="70" y1="16" x2="70" y2="124" stroke="currentColor" strokeWidth="1" />
              <circle cx="70" cy="70" r="4" fill="#171717" />
              <circle cx="98" cy="48" r="3" fill="currentColor" />
            </svg>
            <div
              aria-hidden="true"
              className="mt-2 hidden items-end gap-[3px] sm:flex"
            >
              {[10, 14, 8, 16, 12, 16, 9, 14, 10, 16, 12, 8].map((h, i) => (
                <span
                  key={i}
                  className="inline-block w-[2px] bg-[var(--ink)]"
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <figcaption className="font-mono-label mt-2 text-xs tracking-[0.04em] text-[var(--muted)]">
        {caption}
      </figcaption>
    </figure>
  );
}
