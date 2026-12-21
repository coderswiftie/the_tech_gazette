-- The Tech Gazette (by Tomorrow, Inc.)
-- Initial schema, indexes, helper functions, and Row Level Security policies.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- Allow-listed editor emails for RLS enforcement alongside server-side EDITOR_EMAILS checks.
create table if not exists public.editor_allowlist (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);

create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.editor_allowlist ea
    where ea.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table if not exists public.sources (
  id text primary key,
  name text not null,
  adapter text not null check (adapter in ('rss', 'arxiv', 'hackernews', 'github')),
  url text not null,
  desk text not null check (desk in ('world', 'frontiers', 'lab', 'economy', 'workshop', 'build')),
  region text not null check (region in ('global', 'india')),
  tier int not null check (tier between 1 and 4),
  enabled boolean not null default true,
  allow_scrape boolean not null default false,
  terms_note text not null default '',
  etag text,
  last_modified text,
  last_success_at timestamptz,
  last_error text,
  consecutive_failures int not null default 0
);

create table if not exists public.clusters (
  id uuid primary key default gen_random_uuid(),
  lead_item_id uuid null,
  first_seen_at timestamptz not null default now(),
  source_count int not null default 1 check (source_count >= 1)
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.sources(id) on delete restrict,
  kind text not null check (kind in ('news', 'paper', 'project')),
  url text not null,
  canonical_url text not null unique,
  title text not null,
  excerpt text not null default '' check (char_length(excerpt) <= 500),
  authors text[] not null default '{}',
  published_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  desk text not null check (desk in ('world', 'frontiers', 'lab', 'economy', 'workshop', 'build')),
  region text not null check (region in ('global', 'india')),
  topics text[] not null default '{}',
  cluster_id uuid null references public.clusters(id) on delete set null,
  score numeric not null default 0,
  status text not null default 'live' check (status in ('live', 'hidden')),
  metadata jsonb not null default '{}'::jsonb
);

alter table public.clusters
  drop constraint if exists clusters_lead_item_fk;
alter table public.clusters
  add constraint clusters_lead_item_fk
  foreign key (lead_item_id) references public.items(id) on delete set null deferrable initially deferred;

create index if not exists items_published_at_idx on public.items (published_at desc);
create index if not exists items_desk_status_idx on public.items (desk, status, score desc);
create index if not exists items_cluster_id_idx on public.items (cluster_id);
create index if not exists items_title_trgm_idx on public.items using gin (title gin_trgm_ops);

create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  cluster_id uuid null references public.clusters(id) on delete set null,
  item_id uuid null references public.items(id) on delete set null,
  type text not null check (type in ('the_5', 'research')),
  headline text not null,
  summary text not null,
  why_it_matters text not null default '',
  claims jsonb not null default '[]'::jsonb,
  model text not null,
  prompt_version text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists drafts_status_type_idx on public.drafts (status, type, created_at desc);

create table if not exists public.editions (
  date date primary key,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz
);

create table if not exists public.edition_entries (
  edition_date date not null references public.editions(date) on delete cascade,
  draft_id uuid not null references public.drafts(id) on delete cascade,
  position int not null check (position between 1 and 5),
  primary key (edition_date, draft_id),
  unique (edition_date, position)
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organisation text not null,
  category text not null check (category in ('hackathon', 'scholarship', 'grant', 'conference', 'fellowship', 'other')),
  field text not null,
  location_text text not null default '',
  region text not null default 'global' check (region in ('global', 'india')),
  work_mode text not null default 'unknown' check (work_mode in ('remote', 'hybrid', 'onsite', 'unknown')),
  eligibility text[] not null default '{}',
  compensation text not null default 'undisclosed' check (compensation in ('paid', 'funded', 'unpaid', 'undisclosed')),
  deadline timestamptz null,
  official_url text not null unique,
  first_seen_at timestamptz not null default now(),
  last_verified_at timestamptz not null default now(),
  needs_recheck boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'open', 'closed', 'rejected'))
);

create index if not exists opportunities_status_deadline_idx on public.opportunities (status, deadline asc nulls last);

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null,
  focus text[] not null default '{}',
  city text not null default '',
  region text not null default 'global' check (region in ('global', 'india')),
  is_online boolean not null default false,
  eligibility text not null default '',
  how_to_join text not null default '',
  official_url text not null unique,
  last_checked_at timestamptz,
  last_featured_on date,
  needs_recheck boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'inactive'))
);

create index if not exists communities_status_featured_idx on public.communities (status, last_featured_on asc nulls first);

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  errors jsonb not null default '[]'::jsonb
);

create index if not exists runs_job_started_idx on public.runs (job, started_at desc);

create table if not exists public.corrections (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts(id) on delete cascade,
  note text not null,
  corrected_at timestamptz not null default now()
);

create table if not exists public.deep_links (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts(id) on delete cascade,
  url text not null,
  title text not null,
  publisher text not null,
  published_at timestamptz,
  paywalled boolean not null default false,
  position int not null default 1 check (position between 1 and 4)
);

-- Trigram deduplication helper
create or replace function public.find_similar_news_clusters(
  p_title text,
  p_since timestamptz,
  p_threshold real default 0.55
)
returns table (
  item_id uuid,
  cluster_id uuid,
  title text,
  sim real
)
language sql
stable
as $$
  select
    i.id as item_id,
    i.cluster_id,
    i.title,
    similarity(i.title, p_title) as sim
  from public.items i
  where i.kind = 'news'
    and i.published_at >= p_since
    and similarity(i.title, p_title) >= p_threshold
  order by sim desc
  limit 5;
$$;

-- Enable Row Level Security on every table
alter table public.editor_allowlist enable row level security;
alter table public.sources enable row level security;
alter table public.clusters enable row level security;
alter table public.items enable row level security;
alter table public.drafts enable row level security;
alter table public.editions enable row level security;
alter table public.edition_entries enable row level security;
alter table public.opportunities enable row level security;
alter table public.communities enable row level security;
alter table public.runs enable row level security;
alter table public.corrections enable row level security;
alter table public.deep_links enable row level security;

-- Public read policies (anon & authenticated readers)
create policy "Public reads enabled sources"
  on public.sources for select
  to anon, authenticated
  using (enabled = true);

create policy "Public reads live items"
  on public.items for select
  to anon, authenticated
  using (status = 'live');

create policy "Public reads clusters of live items"
  on public.clusters for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.items i
      where i.cluster_id = clusters.id and i.status = 'live'
    )
  );

create policy "Public reads approved drafts"
  on public.drafts for select
  to anon, authenticated
  using (status = 'approved');

create policy "Public reads published editions"
  on public.editions for select
  to anon, authenticated
  using (status = 'published');

create policy "Public reads published edition entries"
  on public.edition_entries for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.editions e
      join public.drafts d on d.id = edition_entries.draft_id
      where e.date = edition_entries.edition_date
        and e.status = 'published'
        and d.status = 'approved'
    )
  );

create policy "Public reads open opportunities"
  on public.opportunities for select
  to anon, authenticated
  using (status = 'open');

create policy "Public reads approved communities"
  on public.communities for select
  to anon, authenticated
  using (status = 'approved');

create policy "Public reads corrections on approved drafts"
  on public.corrections for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.drafts d
      where d.id = corrections.draft_id and d.status = 'approved'
    )
  );

create policy "Public reads deep links on approved drafts"
  on public.deep_links for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.drafts d
      where d.id = deep_links.draft_id and d.status = 'approved'
    )
  );

-- Editor policies (authenticated + allow-listed in editor_allowlist)
create policy "Editors manage sources"
  on public.sources for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage clusters"
  on public.clusters for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage items"
  on public.items for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage drafts"
  on public.drafts for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage editions"
  on public.editions for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage edition entries"
  on public.edition_entries for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage opportunities"
  on public.opportunities for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage communities"
  on public.communities for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors read runs"
  on public.runs for select
  to authenticated
  using (public.is_editor());

create policy "Editors manage corrections"
  on public.corrections for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

create policy "Editors manage deep links"
  on public.deep_links for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());
