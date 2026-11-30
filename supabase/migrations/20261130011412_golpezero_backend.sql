begin;

create table public.analysis_events (
  id uuid primary key default gen_random_uuid(),
  input_type varchar(12) not null check (input_type in ('message', 'link', 'image')),
  risk varchar(12) not null check (risk in ('baixo', 'atencao', 'alto')),
  score integer not null check (score between 0 and 100),
  signals_count integer not null check (signals_count between 0 and 32),
  duration_ms integer not null check (duration_ms >= 0),
  provider varchar(32) not null,
  input_hash varchar(64) not null check (input_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create index analysis_events_created_at_idx on public.analysis_events (created_at);

create table public.official_entities (
  id uuid primary key default gen_random_uuid(),
  name varchar(100) not null unique,
  category varchar(40) not null,
  official_domains text[] not null check (cardinality(official_domains) between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.analysis_events enable row level security;
alter table public.official_entities enable row level security;

revoke all on public.analysis_events, public.official_entities from public, anon, authenticated, service_role;
grant insert on public.analysis_events to service_role;
grant select on public.official_entities to service_role;

insert into public.official_entities (name, category, official_domains) values
  ('Itaú', 'banco', array['itau.com.br']),
  ('Nubank', 'banco', array['nubank.com.br', 'nu.com.br']),
  ('Bradesco', 'banco', array['bradesco.com.br', 'banco.bradesco']),
  ('Santander', 'banco', array['santander.com.br']),
  ('Caixa', 'banco', array['caixa.gov.br']),
  ('Banco do Brasil', 'banco', array['bb.com.br']),
  ('Mercado Livre', 'comercio', array['mercadolivre.com.br']),
  ('Mercado Pago', 'pagamento', array['mercadopago.com.br']),
  ('Correios', 'servico', array['correios.com.br']),
  ('Receita Federal', 'governo', array['receita.fazenda.gov.br', 'receita.economia.gov.br', 'gov.br']),
  ('Serasa', 'credito', array['serasa.com.br']);

commit;
