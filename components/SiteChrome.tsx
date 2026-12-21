import Link from "next/link";

interface SiteChromeProps {
  currentPath: "/" | "/day" | "/communities" | "/about/sources";
  editionDateLabel?: string;
  lastUpdatedLabel?: string;
  children: React.ReactNode;
}

export function SiteChrome({
  currentPath,
  editionDateLabel,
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
      <header className="mx-auto max-w-[45rem] px-5 pt-8 pb-5">
        <div className="text-center">
          <Link
            href="/"
            className="inline-block no-underline focus-visible:outline-2"
            style={{ textDecoration: "none", color: "var(--ink)" }}
          >
            <span className="font-serif text-[2rem] leading-none tracking-[-0.015em] text-[var(--ink)] sm:text-[2.5rem]">
              The Tech{" "}
            </span>
            <span className="font-masthead-script text-[3.1rem] leading-[0.8] text-[var(--accent)] sm:text-[4rem]">
              Gazette
            </span>
          </Link>

          {editionDateLabel && (
            <p className="mt-2 text-sm tracking-[0.04em] text-[var(--muted)]">
              {editionDateLabel}
              {lastUpdatedLabel ? ` · Updated ${lastUpdatedLabel}` : ""}
            </p>
          )}
        </div>

        <nav
          aria-label="Primary"
          className="mt-5 border-t border-b-[1.5px] border-t-[var(--rule)] border-b-[var(--accent)] py-2.5"
        >
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.9375rem]">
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
                    className={`inline-block py-1 ${
                      isCurrent ? "font-semibold text-[var(--accent)]" : "text-[var(--ink)]"
                    }`}
                    style={
                      isCurrent
                        ? { textDecorationThickness: "2px" }
                        : { color: "var(--ink)", textDecoration: "none" }
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <main id="content" tabIndex={-1} className="outline-none">
        {children}
      </main>

      <footer className="mx-auto mt-16 max-w-[45rem] border-t border-[var(--rule)] px-5 py-8 text-sm text-[var(--muted)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>
            <strong className="font-medium text-[var(--ink)]">The Tech Gazette</strong>, by{" "}
            <strong className="font-medium text-[var(--ink)]">Tomorrow, Inc.</strong>
          </p>
          <ul className="flex flex-wrap gap-5">
            <li>
              <Link href="/about/sources">Sources &amp; AI policy</Link>
            </li>
            <li>
              <Link href="/communities">Communities</Link>
            </li>
            <li>
              <a href="/feed.xml">RSS feed</a>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
