-- Parking game research prototype schema
-- Run once in Supabase SQL Editor. Uses anonymous participant IDs and stores no names or emails.

create extension if not exists pgcrypto;

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  consent_version text not null,
  consented_at timestamptz not null default now(),
  self_report jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  game_version text not null default 'prototype-1',
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text check (end_reason in ('bankrupt', 'shift_complete', 'abandoned')),
  starting_balance integer not null default 100 check (starting_balance >= 0),
  ending_balance integer check (ending_balance >= 0),
  vehicle_id text not null default 'starter',
  scenario_id text not null default 'market-evening'
);

create table if not exists public.game_events (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  event_id uuid not null unique default gen_random_uuid(),
  event_type text not null check (event_type in (
    'job_selected', 'parking_forecast', 'route_selected', 'search_started',
    'parking_option_seen', 'parking_decision', 'job_started', 'job_completed',
    'upgrade_purchased', 'subscription_purchased', 'shift_ended'
  )),
  sequence_no integer not null check (sequence_no > 0),
  occurred_at timestamptz not null default now(),
  game_time_seconds integer not null check (game_time_seconds >= 0),
  payload jsonb not null default '{}'::jsonb,
  unique (session_id, sequence_no)
);

create table if not exists public.wallet_transactions (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  event_id uuid not null unique,
  amount integer not null check (amount <> 0),
  category text not null check (category in (
    'delivery_income', 'street_parking', 'garage_parking', 'fuel', 'fine',
    'vehicle_purchase', 'vehicle_upgrade', 'parking_subscription'
  )),
  balance_after integer not null check (balance_after >= 0),
  game_time_seconds integer not null check (game_time_seconds >= 0),
  created_at timestamptz not null default now()
);

alter table public.participants enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_events enable row level security;
alter table public.wallet_transactions enable row level security;

-- Browser clients can create a participant and session, then append research events.
-- No public SELECT/UPDATE/DELETE policies are created. Raw participant data stays private.
grant insert on public.participants to anon, authenticated;
grant insert on public.game_sessions to anon, authenticated;
grant insert on public.game_events to anon, authenticated;
grant insert on public.wallet_transactions to anon, authenticated;
grant usage, select on sequence public.game_events_id_seq to anon, authenticated;
grant usage, select on sequence public.wallet_transactions_id_seq to anon, authenticated;

 drop policy if exists "participants insert only" on public.participants;
create policy "participants insert only" on public.participants
  for insert to anon, authenticated with check (true);

drop policy if exists "sessions insert only" on public.game_sessions;
create policy "sessions insert only" on public.game_sessions
  for insert to anon, authenticated with check (true);

drop policy if exists "events insert only" on public.game_events;
create policy "events insert only" on public.game_events
  for insert to anon, authenticated with check (true);

drop policy if exists "wallet insert only" on public.wallet_transactions;
create policy "wallet insert only" on public.wallet_transactions
  for insert to anon, authenticated with check (true);
