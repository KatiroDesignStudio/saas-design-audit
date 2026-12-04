create table public.profiles (
  id uuid primary key,
  nom text
);
alter table public.profiles enable row level security;

create table public.notes (
  id uuid primary key,
  contenu text
);

create policy "lecture publique" on public.profiles for select using (true);
