-- ============================================================
-- NEXUS LIFE — Patch v3
-- Cole este arquivo no SQL Editor do Supabase e clique em Run
-- Ele adiciona as colunas que podem estar faltando com segurança
-- ============================================================

-- Colunas da tabela study_sessions que podem estar faltando
alter table study_sessions add column if not exists subject_id       uuid references subjects(id) on delete set null;
alter table study_sessions add column if not exists subject_name     text not null default '';
alter table study_sessions add column if not exists topic            text;
alter table study_sessions add column if not exists questions_done   int default 0;
alter table study_sessions add column if not exists questions_correct int default 0;
alter table study_sessions add column if not exists questions_wrong  int default 0;

-- Corrige a coluna "subject" original (renomeia se existir, sem quebrar)
-- Se a coluna "subject" existe mas "subject_name" ainda está vazia,
-- copia os dados
update study_sessions
set subject_name = subject
where subject_name = '' and subject is not null and subject != '';

-- Tabelas novas (idempotente — não recria se já existir)
create table if not exists wrong_questions (
  id             uuid default uuid_generate_v4() primary key,
  user_id        uuid references profiles(id) on delete cascade not null,
  subject_id     uuid references subjects(id) on delete set null,
  subject_name   text not null,
  topic          text not null,
  question       text not null,
  user_answer    text,
  correct_answer text,
  notes          text,
  reviewed       boolean default false,
  created_at     timestamptz default now()
);
alter table wrong_questions enable row level security;
drop policy if exists "own wrong_questions" on wrong_questions;
create policy "own wrong_questions" on wrong_questions for all using (auth.uid() = user_id);

create table if not exists study_plans (
  id         uuid default uuid_generate_v4() primary key,
  user_id    uuid references profiles(id) on delete cascade not null,
  title      text not null,
  content    text not null,
  exam_date  date,
  created_at timestamptz default now()
);
alter table study_plans enable row level security;
drop policy if exists "own study_plans" on study_plans;
create policy "own study_plans" on study_plans for all using (auth.uid() = user_id);

create table if not exists custom_categories (
  id         uuid default uuid_generate_v4() primary key,
  user_id    uuid references profiles(id) on delete cascade not null,
  type       text not null,
  name       text not null,
  color      text default '#7C3AED',
  icon       text default '📌',
  created_at timestamptz default now(),
  unique(user_id, type, name)
);
alter table custom_categories enable row level security;
drop policy if exists "own categories" on custom_categories;
create policy "own categories" on custom_categories for all using (auth.uid() = user_id);

create table if not exists credit_purchases (
  id           uuid default uuid_generate_v4() primary key,
  user_id      uuid references profiles(id) on delete cascade not null,
  description  text not null,
  total_amount numeric(10,2) not null,
  installments int not null default 1,
  start_date   date not null default current_date,
  category     text not null default 'Outros',
  card_name    text default 'Cartao principal',
  created_at   timestamptz default now()
);
alter table credit_purchases enable row level security;
drop policy if exists "own credit" on credit_purchases;
create policy "own credit" on credit_purchases for all using (auth.uid() = user_id);

create table if not exists transactions (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  description text not null,
  amount      numeric(10,2) not null,
  type        text not null check (type in ('receita','despesa')),
  category    text not null default 'Outros',
  date        date default current_date,
  created_at  timestamptz default now()
);
alter table transactions enable row level security;
drop policy if exists "own transactions" on transactions;
create policy "own transactions" on transactions for all using (auth.uid() = user_id);

create table if not exists revisions (
  id             uuid default uuid_generate_v4() primary key,
  user_id        uuid references profiles(id) on delete cascade not null,
  subject_id     uuid references subjects(id) on delete set null,
  subject_name   text not null,
  topic          text not null,
  scheduled_date date not null,
  done           boolean default false,
  created_at     timestamptz default now()
);
alter table revisions enable row level security;
drop policy if exists "own revisions" on revisions;
create policy "own revisions" on revisions for all using (auth.uid() = user_id);
