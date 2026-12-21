import type { DeeperSourceLink } from "@/lib/db/queries";
import { formatShortDate } from "@/lib/time";

interface GoDeeperListProps {
  links: DeeperSourceLink[];
  label?: string;
}

export function GoDeeperList({ links, label = "Go deeper" }: GoDeeperListProps) {
  if (links.length === 0) return null;

  return (
    <details className="go-deeper mt-2">
      <summary>
        {label} ({links.length})
      </summary>
      <ul className="mt-2 space-y-2 border-l border-[var(--rule)] pl-4 text-[0.9375rem] leading-snug">
        {links.slice(0, 4).map((link) => (
          <li key={link.id}>
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.title}
            </a>
            <span className="ml-2 text-xs text-[var(--muted)]">
              {link.publisher}
              {link.published_at ? ` · ${formatShortDate(link.published_at)}` : ""}
              {link.is_primary ? " · Primary source" : ""}
              {link.paywalled ? " · Paywall" : ""}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
