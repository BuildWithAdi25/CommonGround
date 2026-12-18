-- CommonGround Supabase PostgreSQL Schema & Row Level Security

create table if not exists public.open_spaces (
  id text primary key,
  name text not null,
  category text not null,
  city text not null,
  locality text not null,
  address text not null,
  description text not null,
  accent_color text not null default '#7A0404',
  amenities text[] not null default '{}',
  activities text[] not null default '{}',
  opening_hours text not null,
  entry_price text not null,
  access_type text not null,
  verification_status text not null default 'Demo Listing',
  partner_links jsonb not null default '[]'::jsonb,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id text primary key,
  reference text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  space_id text not null references public.open_spaces(id) on delete cascade,
  resource_id text,
  visit_date date not null,
  start_time text not null,
  end_time text not null,
  visitor_count integer not null default 1,
  activity text not null,
  visitor_details jsonb not null default '{}'::jsonb,
  status text not null default 'Confirmed',
  access_type text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.community_signals (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  space_id text references public.open_spaces(id) on delete set null,
  type text not null,
  title text not null,
  description text not null,
  category text not null,
  location text not null,
  status text not null default 'submitted',
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.open_spaces enable row level security;
alter table public.bookings enable row level security;
alter table public.community_signals enable row level security;

-- Public read policies
create policy "Public read open_spaces" on public.open_spaces for select using (true);
create policy "Public read community_signals" on public.community_signals for select using (true);
create policy "Authenticated insert community_signals" on public.community_signals for insert with check (auth.uid() is not null);
create policy "Users read own bookings" on public.bookings for select using (auth.uid() = user_id or user_id is null);
create policy "Users insert bookings" on public.bookings for insert with check (auth.uid() = user_id or user_id is null);
