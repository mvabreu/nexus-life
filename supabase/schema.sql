-- ============================================================
-- NEXUS LIFE — Schema completo do banco de dados (Supabase SQL)
-- Cole este arquivo inteiro no SQL Editor do Supabase
-- ============================================================

-- Habilitar UUID
create extension if not exists "uuid-ossp";

-- ========================
-- PERFIS (gamificação)
-- ========================
create table if not exists profiles (
  id          uuid references auth.users on delete cascade primary key,
  name        text,
  avatar_url  text,
  level       int  default 1,
  xp          int  default 0,
  coins       int  default 0,
  streak      int  default 0,
  last_active date default current_date,
  created_at  timestamptz default now()
);

-- Trigger: cria perfil automaticamente ao cadastrar
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, name, avatar_url)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ========================
-- TAREFAS
-- ========================
create table if not exists tasks (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  title       text not null,
  category    text default 'pessoal',   -- pessoal | estudos | saude | casa | urgente
  done        boolean default false,
  xp_reward   int  default 30,
  due_date    date,
  created_at  timestamptz default now()
);

-- ========================
-- HÁBITOS
-- ========================
create table if not exists habits (
  id              uuid default uuid_generate_v4() primary key,
  user_id         uuid references profiles(id) on delete cascade not null,
  name            text not null,
  icon            text default '⭐',
  description     text,
  current_streak  int  default 0,
  best_streak     int  default 0,
  xp_reward       int  default 20,
  created_at      timestamptz default now()
);

create table if not exists habit_logs (
  id          uuid default uuid_generate_v4() primary key,
  habit_id    uuid references habits(id) on delete cascade not null,
  user_id     uuid references profiles(id) on delete cascade not null,
  completed_at date default current_date,
  unique(habit_id, completed_at)
);

-- ========================
-- SESSÕES DE ESTUDO (Pomodoro)
-- ========================
create table if not exists study_sessions (
  id           uuid default uuid_generate_v4() primary key,
  user_id      uuid references profiles(id) on delete cascade not null,
  subject      text not null,
  duration_min int  not null,
  xp_earned    int  default 0,
  session_date date default current_date,
  created_at   timestamptz default now()
);

-- ========================
-- MATÉRIAS DO CONCURSO
-- ========================
create table if not exists subjects (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  name        text not null,
  color       text default '#7C3AED',
  target_hours int default 20,
  studied_hours numeric(5,1) default 0,
  questions_correct int default 0,
  questions_total   int default 0,
  created_at  timestamptz default now()
);

-- ========================
-- QUESTÕES DO SIMULADO
-- ========================
create table if not exists questions (
  id          uuid default uuid_generate_v4() primary key,
  subject     text not null,
  statement   text not null,
  option_a    text not null,
  option_b    text not null,
  option_c    text not null,
  option_d    text not null,
  correct     char(1) not null, -- a | b | c | d
  explanation text,
  difficulty  text default 'media', -- facil | media | dificil
  created_at  timestamptz default now()
);

create table if not exists question_attempts (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  question_id uuid references questions(id) on delete cascade not null,
  answer      char(1) not null,
  correct     boolean not null,
  attempted_at timestamptz default now()
);

-- ========================
-- REFEIÇÕES (Nutrição)
-- ========================
create table if not exists meals (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  name        text not null,
  meal_type   text default 'almoco', -- cafe | almoco | lanche | jantar | ceia
  calories    int  default 0,
  protein     numeric(6,1) default 0,
  carbs       numeric(6,1) default 0,
  fat         numeric(6,1) default 0,
  eaten_at    date default current_date,
  created_at  timestamptz default now()
);

create table if not exists water_logs (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  glasses     int  default 0,
  log_date    date default current_date,
  unique(user_id, log_date)
);

-- ========================
-- TREINOS (Fitness)
-- ========================
create table if not exists workouts (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  name        text not null,
  workout_type text default 'musculacao', -- musculacao | cardio | yoga | outro
  duration_min int  default 0,
  calories_burned int default 0,
  done        boolean default false,
  workout_date date default current_date,
  created_at  timestamptz default now()
);

create table if not exists exercises (
  id          uuid default uuid_generate_v4() primary key,
  workout_id  uuid references workouts(id) on delete cascade not null,
  name        text not null,
  sets        int  default 3,
  reps        int  default 12,
  weight_kg   numeric(5,1) default 0,
  done        boolean default false
);

-- ========================
-- CONQUISTAS (Badges)
-- ========================
create table if not exists achievements (
  id          uuid default uuid_generate_v4() primary key,
  key         text unique not null,   -- ex: 'streak_7', 'level_10'
  name        text not null,
  description text,
  icon        text default '🏆',
  xp_reward   int  default 200
);

create table if not exists user_achievements (
  id             uuid default uuid_generate_v4() primary key,
  user_id        uuid references profiles(id) on delete cascade not null,
  achievement_id uuid references achievements(id) on delete cascade not null,
  earned_at      timestamptz default now(),
  unique(user_id, achievement_id)
);

-- ========================
-- RLS (Row Level Security)
-- Garante que cada usuário acessa só seus dados
-- ========================
alter table profiles          enable row level security;
alter table tasks              enable row level security;
alter table habits             enable row level security;
alter table habit_logs         enable row level security;
alter table study_sessions     enable row level security;
alter table subjects           enable row level security;
alter table meals              enable row level security;
alter table water_logs         enable row level security;
alter table workouts           enable row level security;
alter table exercises          enable row level security;
alter table user_achievements  enable row level security;
alter table question_attempts  enable row level security;

-- Políticas: usuário acessa só o próprio dado
create policy "own profile"    on profiles          for all using (auth.uid() = id);
create policy "own tasks"      on tasks             for all using (auth.uid() = user_id);
create policy "own habits"     on habits            for all using (auth.uid() = user_id);
create policy "own habit_logs" on habit_logs        for all using (auth.uid() = user_id);
create policy "own sessions"   on study_sessions    for all using (auth.uid() = user_id);
create policy "own subjects"   on subjects          for all using (auth.uid() = user_id);
create policy "own meals"      on meals             for all using (auth.uid() = user_id);
create policy "own water"      on water_logs        for all using (auth.uid() = user_id);
create policy "own workouts"   on workouts          for all using (auth.uid() = user_id);
create policy "own exercises"  on exercises         for all using (
  workout_id in (select id from workouts where user_id = auth.uid())
);
create policy "own badges"     on user_achievements for all using (auth.uid() = user_id);
create policy "own attempts"   on question_attempts for all using (auth.uid() = user_id);
create policy "read questions" on questions         for select using (true);

-- ========================
-- DADOS INICIAIS — Conquistas
-- ========================
insert into achievements (key, name, description, icon, xp_reward) values
  ('streak_7',    'Maratonista',     '7 dias de estudo seguidos',   '🏁', 200),
  ('streak_21',   'Lenda',           '21 dias de estudo seguidos',  '🔥', 1000),
  ('streak_30',   'Inabalável',      '30 dias de estudo seguidos',  '👑', 2000),
  ('level_5',     'Promissor',       'Atingiu o nível 5',           '⭐', 100),
  ('level_10',    'Dedicado',        'Atingiu o nível 10',          '🌟', 300),
  ('level_20',    'Iluminado',       'Atingiu o nível 20',          '✨', 1000),
  ('questions_100','Atirador',       '100 questões respondidas',    '🎯', 250),
  ('questions_500','Sniper',         '500 questões respondidas',    '🏹', 800),
  ('workouts_15', 'Corpo São',       '15 treinos no mês',           '🏋️', 300),
  ('habits_7',    'Hábito Forjado',  'Hábito com 7 dias seguidos',  '🧠', 200),
  ('pomodoro_50', 'Pomodoro King',   '50 sessões de foco',          '⏱️', 300)
on conflict (key) do nothing;

-- ========================
-- DADOS INICIAIS — Questões de exemplo
-- ========================
insert into questions (subject, statement, option_a, option_b, option_c, option_d, correct, explanation, difficulty) values
(
  'Direito Constitucional',
  'São direitos sociais, nos termos do art. 6º da Constituição Federal, EXCETO:',
  'A educação e a saúde',
  'O transporte e a alimentação',
  'A liberdade de expressão',
  'A moradia e o lazer',
  'c',
  'A liberdade de expressão é direito individual (art. 5º), não social. Os direitos sociais estão no art. 6º.',
  'media'
),
(
  'Português',
  'Assinale a alternativa em que o uso da vírgula está INCORRETO:',
  'João, meu amigo, chegou cedo.',
  'Comprei pão, leite e manteiga.',
  'Se você estudar, passará na prova.',
  'Ele, correu muito, mas chegou tarde.',
  'd',
  'Não se separa com vírgula o sujeito do predicado. "Ele correu muito" não deve ter vírgula após o sujeito.',
  'facil'
),
(
  'Raciocínio Lógico',
  'Se todo A é B, e nenhum B é C, então:',
  'Todo A é C',
  'Nenhum A é C',
  'Algum A é C',
  'Nenhuma conclusão é possível',
  'b',
  'Por silogismo: se A⊆B e B∩C=∅, então A∩C=∅, ou seja, nenhum A é C.',
  'media'
);

-- ========================
-- FINANCAS
-- ========================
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
create policy "own transactions" on transactions for all using (auth.uid() = user_id);

-- ========================
-- REVISOES DE ESTUDO
-- ========================
create table if not exists revisions (
  id            uuid default uuid_generate_v4() primary key,
  user_id       uuid references profiles(id) on delete cascade not null,
  subject_id    uuid references subjects(id) on delete set null,
  subject_name  text not null,
  topic         text not null,
  scheduled_date date not null,
  done          boolean default false,
  created_at    timestamptz default now()
);
alter table revisions enable row level security;
create policy "own revisions" on revisions for all using (auth.uid() = user_id);

-- Ajusta study_sessions para ter subject_id e topic
alter table study_sessions add column if not exists subject_id uuid references subjects(id) on delete set null;
alter table study_sessions add column if not exists subject_name text not null default '';
alter table study_sessions add column if not exists topic text;
alter table study_sessions add column if not exists questions_done int default 0;

-- ========================
-- QUESTOES ERRADAS (para revisao)
-- ========================
create table if not exists wrong_questions (
  id           uuid default uuid_generate_v4() primary key,
  user_id      uuid references profiles(id) on delete cascade not null,
  subject_id   uuid references subjects(id) on delete set null,
  subject_name text not null,
  topic        text not null,
  question     text not null,
  user_answer  text,
  correct_answer text,
  notes        text,
  reviewed     boolean default false,
  created_at   timestamptz default now()
);
alter table wrong_questions enable row level security;
create policy "own wrong_questions" on wrong_questions for all using (auth.uid() = user_id);

-- ========================
-- PLANOS DE ESTUDO SALVOS (gerados pela IA)
-- ========================
create table if not exists study_plans (
  id          uuid default uuid_generate_v4() primary key,
  user_id     uuid references profiles(id) on delete cascade not null,
  title       text not null,
  content     text not null,  -- texto completo do plano
  exam_date   date,
  created_at  timestamptz default now()
);
alter table study_plans enable row level security;
create policy "own study_plans" on study_plans for all using (auth.uid() = user_id);

-- ========================
-- CATEGORIAS CUSTOMIZADAS
-- ========================
create table if not exists custom_categories (
  id        uuid default uuid_generate_v4() primary key,
  user_id   uuid references profiles(id) on delete cascade not null,
  type      text not null, -- 'task' | 'expense' | 'income'
  name      text not null,
  color     text default '#7C3AED',
  icon      text default '📌',
  created_at timestamptz default now(),
  unique(user_id, type, name)
);
alter table custom_categories enable row level security;
create policy "own categories" on custom_categories for all using (auth.uid() = user_id);

-- ========================
-- CARTAO DE CREDITO / PARCELAMENTOS
-- ========================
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
create policy "own credit" on credit_purchases for all using (auth.uid() = user_id);

-- Adiciona coluna hits/misses nas sessoes de estudo
alter table study_sessions add column if not exists questions_correct int default 0;
alter table study_sessions add column if not exists questions_wrong   int default 0;
