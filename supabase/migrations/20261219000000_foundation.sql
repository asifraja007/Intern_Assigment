-- Run as the migration owner. Only the Next.js server uses service_role.
-- Keep this schema outside the Data API's list of exposed schemas.
create schema tokentrim_private;
revoke all on schema tokentrim_private from public, anon, authenticated;
grant usage on schema tokentrim_private to service_role;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  pricing_version text not null check (pricing_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
  rules_version text not null check (rules_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
  created_at timestamptz not null default now()
);

-- Only catalog keys and typed values cross into a shareable report.
-- A workload name or a raw description may contain a customer's identity.
create table public.workload_snapshots (
  report_id uuid references public.reports on delete cascade,
  line_no integer check (line_no between 1 and 50),
  primary key (report_id, line_no),
  model_key text not null check (model_key ~ '^[A-Za-z0-9._:/-]{1,160}$'),
  monthly_requests bigint not null check (monthly_requests between 0 and 1000000000000),
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  task text not null check (task in ('chat','classification','summarisation','code','rag','agentic')),
  quality text not null check (quality in ('frontier','balanced','economy')),
  prefix_pct numeric not null check (prefix_pct between 0 and 100),
  batch_pct numeric not null check (batch_pct between 0 and 100),
  recommended_key text not null check (recommended_key ~ '^[A-Za-z0-9._:/-]{1,160}$'),
  route_key text check (route_key ~ '^[A-Za-z0-9._:/-]{1,160}$'),
  route_pct numeric not null check (route_pct between 0 and 100),
  check ((route_key is null) = (route_pct = 0)),
  check (route_key is null or (recommended_key = model_key and route_key <> model_key)),
  current_usd numeric not null check (current_usd >= 0 and current_usd < 'Infinity'::numeric),
  replacement_usd numeric not null check (replacement_usd >= 0),
  cache_usd numeric not null check (cache_usd >= 0),
  batch_usd numeric not null check (batch_usd >= 0),
  routing_usd numeric not null check (routing_usd >= 0),
  commitment_usd numeric not null check (commitment_usd >= 0),
  -- All five numbers are incremental monthly savings in USD.
  optimised_usd numeric generated always as
    (current_usd - replacement_usd - cache_usd - batch_usd - routing_usd - commitment_usd) stored,
  check (optimised_usd between 0 and current_usd),
  check (replacement_usd = 0 or model_key <> recommended_key),
  check (routing_usd = 0 or route_key is not null)
);

-- One email delivery per report and normalised recipient.
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports on delete cascade,
  email text not null check (char_length(email) <= 254 and email = lower(email)
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  company text check (char_length(company) between 1 and 120),
  job_role text check (char_length(job_role) between 1 and 100),
  spend_band text check (char_length(spend_band) between 1 and 40),
  created_at timestamptz not null default now(),
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending','sending','accepted','failed')),
  provider_message_id text unique,
  check ((delivery_status = 'accepted') = (provider_message_id is not null)),
  unique (report_id, email)
);

create table public.price_alert_subscriptions (
  lead_id uuid primary key references public.leads on delete cascade,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz check (unsubscribed_at >= subscribed_at)
);

create table public.consultation_requests (
  lead_id uuid primary key references public.leads on delete cascade,
  requested_at timestamptz not null default now(),
  status text not null default 'requested' check (status in ('requested','contacted','closed'))
);
create index open_consultations on public.consultation_requests (requested_at)
  where status = 'requested';

create table tokentrim_private.rate_windows (
  window_start timestamptz,
  scope text check (scope in ('intake','lead','report')),
  ip_hash text check (ip_hash ~ '^[a-f0-9]{64}$'),
  hits integer not null check (hits > 0),
  primary key (window_start, scope, ip_hash)
);

create table tokentrim_private.ai_daily_budgets (
  utc_day date primary key,
  reserved_microusd integer not null check (reserved_microusd between 1 and 5000000)
);

create table public.ai_usage (
  attempt_id uuid primary key,
  utc_day date not null references tokentrim_private.ai_daily_budgets,
  reserved_microusd integer not null check (reserved_microusd between 1 and 5000000),
  created_at timestamptz not null default now(),
  outcome text not null default 'reserved'
    check (outcome in ('reserved','success','timeout','invalid','failed')),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0)
);
create index ai_usage_by_day on public.ai_usage (utc_day);

-- One transaction writes both the header and every line. Unexpected JSON
-- properties go nowhere. Reject untrusted requests in the route before this RPC.
create function public.save_report(p_pricing_version text, p_rules_version text, p_lines jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  new_id uuid;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
    or jsonb_array_length(p_lines) not between 1 and 50 then
    raise exception 'Expected 1 to 50 workload lines';
  end if;

  insert into public.reports (pricing_version, rules_version)
    values (p_pricing_version, p_rules_version) returning id into new_id;
  insert into public.workload_snapshots (
    report_id, line_no, model_key, monthly_requests, input_tokens, output_tokens,
    task, quality, prefix_pct, batch_pct, recommended_key, route_key, route_pct,
    current_usd, replacement_usd, cache_usd, batch_usd, routing_usd, commitment_usd
  )
  select new_id, item.ordinality, w.model_key, w.monthly_requests, w.input_tokens,
    w.output_tokens, w.task, w.quality, w.prefix_pct, w.batch_pct, w.recommended_key,
    w.route_key, w.route_pct, w.current_usd, w.replacement_usd, w.cache_usd, w.batch_usd,
    w.routing_usd, w.commitment_usd
  from jsonb_array_elements(p_lines) with ordinality as item
  cross join lateral jsonb_populate_record(null::public.workload_snapshots, item.value) w;
  return new_id;
end;
$$;

create function public.take_rate_limit(p_scope text, p_ip_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  max_hits integer := case p_scope when 'intake' then 5 when 'lead' then 5 when 'report' then 30 end;
begin
  if max_hits is null or p_ip_hash is null then return false; end if;
  insert into tokentrim_private.rate_windows as w (window_start, scope, ip_hash, hits)
  values (date_trunc('hour', clock_timestamp(), 'UTC'), p_scope, p_ip_hash, 1)
  on conflict (window_start, scope, ip_hash) do update
    set hits = w.hits + 1 where w.hits < max_hits;
  return found;
end;
$$;

-- Only a committed true permits one outbound AI call. Never refund a failure
-- because the provider may have processed it despite a timeout on our end.
create function public.reserve_ai_attempt(p_ip_hash text, p_attempt_id uuid, p_max_microusd integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  today date := (clock_timestamp() at time zone 'UTC')::date;
begin
  if p_attempt_id is null or p_max_microusd is null
    or p_max_microusd not between 1 and 5000000 then return false; end if;
  if not public.take_rate_limit('intake', p_ip_hash) then return false; end if;

  -- Contending requests serialize on one row. The predicate runs against
  -- the latest reserved total while PostgreSQL holds the row lock.
  insert into tokentrim_private.ai_daily_budgets as b (utc_day, reserved_microusd)
  values (today, p_max_microusd)
  on conflict (utc_day) do update
    set reserved_microusd = b.reserved_microusd + excluded.reserved_microusd
    where b.reserved_microusd + excluded.reserved_microusd <= 5000000;
  if not found then return false; end if;

  insert into public.ai_usage (attempt_id, utc_day, reserved_microusd)
  values (p_attempt_id, today, p_max_microusd);
  return true;
exception when unique_violation then
  -- A repeated attempt ID rolls back this entire block, including the debit.
  return false;
end;
$$;

-- Deny by default. Supabase service_role bypasses RLS, but still needs grants.
alter table public.reports enable row level security;
alter table public.workload_snapshots enable row level security;
alter table public.leads enable row level security;
alter table public.price_alert_subscriptions enable row level security;
alter table public.consultation_requests enable row level security;
alter table public.ai_usage enable row level security;
alter table tokentrim_private.ai_daily_budgets enable row level security;
alter table tokentrim_private.rate_windows enable row level security;

revoke all on public.reports, public.workload_snapshots, public.leads,
  public.price_alert_subscriptions, public.consultation_requests, public.ai_usage,
  tokentrim_private.ai_daily_budgets, tokentrim_private.rate_windows
  from public, anon, authenticated, service_role;
grant select, insert on public.reports, public.workload_snapshots, public.leads,
  public.price_alert_subscriptions, public.consultation_requests, public.ai_usage,
  tokentrim_private.ai_daily_budgets, tokentrim_private.rate_windows to service_role;
grant update (hits) on tokentrim_private.rate_windows to service_role;
grant update (reserved_microusd) on tokentrim_private.ai_daily_budgets to service_role;
grant update (outcome, input_tokens, output_tokens) on public.ai_usage to service_role;
grant update (delivery_status, provider_message_id) on public.leads to service_role;
grant update (unsubscribed_at) on public.price_alert_subscriptions to service_role;
grant update (status) on public.consultation_requests to service_role;

revoke all on function public.save_report(text, text, jsonb),
  public.reserve_ai_attempt(text, uuid, integer), public.take_rate_limit(text, text)
  from public, anon, authenticated;
grant execute on function public.save_report(text, text, jsonb),
  public.reserve_ai_attempt(text, uuid, integer), public.take_rate_limit(text, text)
  to service_role;
