import Link from "next/link";

interface SiteChromeProps {
  currentPath: "/" | "/day" | "/communities" | "/about/sources";
  utilityDateLabel?: string;
  lastUpdatedLabel?: string;
  children: React.ReactNode;
}

export function SiteChrome({
  currentPath,
  utilityDateLabel,
  lastUpdatedLabel,
  children,
}: SiteChromeProps) {
  const navItems: Array<{ href: "/" | "/day" | "/communities" | "/about/sources"; label: string }> = [
    { href: "/", label: "Today" },
    { href: "/day", label: "Archive" },
    { href: "/communities", label: "Communities" },
    { href: "/about/sources", label: "About" },
  ];

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <div className="mx-auto max-w-[1120px] px-5 pb-16 sm:px-8 lg:px-10">
        {/* Top utility bar: date + primary navigation */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-sm text-[var(--muted)] sm:min-h-[56px] sm:py-0">
          <span className="font-mono-label text-xs tracking-[0.06em] uppercase sm:text-[13px]">
            {utilityDateLabel ?? "THE TECH GAZETTE"}
          </span>

          <nav aria-label="Primary">
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 sm:gap-x-7">
              {navItems.map((item) => {
                const isCurrent =
                  item.href === "/"
                    ? currentPath === "/"
                    : currentPath.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`inline-flex min-h-10 items-center text-sm ${
                        isCurrent
                          ? "font-medium text-[var(--accent)]"
                          : "text-[var(--ink)]"
                      }`}
                      style={
                        isCurrent
                          ? { textDecorationThickness: "2px" }
                          : { color: "var(--ink)" }
                      }
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        {/* Masthead */}
        <header className="border-t-2 border-t-[var(--accent)] border-b border-b-[var(--rule)] pt-4 pb-4 text-center sm:pt-5 sm:pb-[18px]">
          <Link
            href="/"
            aria-label="The Tech Gazette"
            className="inline-flex flex-wrap items-baseline justify-center gap-x-2.5 sm:gap-x-3.5"
            style={{ textDecoration: "none", color: "var(--ink)" }}
          >
            <span className="font-serif text-[clamp(1.375rem,1rem+1.4vw,1.875rem)] leading-none tracking-[-0.01em] text-[var(--ink)]">
              The Tech
            </span>{" "}
            <span className="font-masthead-script text-[clamp(3.25rem,1.9rem+5vw,6.25rem)] leading-[0.82] text-[var(--accent)]">
              Gazette
            </span>
          </Link>

          <p className="font-mono-label mt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] tracking-[0.06em] text-[var(--muted)] uppercase sm:text-[13px]">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-[var(--accent)]"
            />
            <span>
              {lastUpdatedLabel
                ? `UPDATED ${lastUpdatedLabel} · BY TOMORROW, INC.`
                : "DAILY EDITION · BY TOMORROW, INC."}
            </span>
          </p>
        </header>

        <main id="content" tabIndex={-1} className="outline-none">
          {children}
        </main>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--rule)] pt-5 text-sm text-[var(--muted)]">
          <span>
            <strong className="font-medium text-[var(--ink)]">The Tech Gazette</strong>, by{" "}
            <strong className="font-medium text-[var(--ink)]">Tomorrow, Inc.</strong>
          </span>
          <ul className="flex flex-wrap gap-6">
            <li>
              <Link href="/about/sources">Sources &amp; Corrections</Link>
            </li>
            <li>
              <Link href="/communities">Communities</Link>
            </li>
            <li>
              <a href="/feed.xml">RSS</a>
            </li>
          </ul>
        </footer>
      </div>
    </div>
  );
}
