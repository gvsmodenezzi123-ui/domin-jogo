-- Buxaria, versão 4.1: o save na nuvem.
-- Cole tudo no Supabase (SQL Editor → New query → Run). Pode rodar de novo sem estragar nada.

-- Um save por jogador: a fotografia do que o jogo guarda no aparelho, e a `rev` que sobe a cada
-- gravação (o aparelho só grava por cima da rev que conhece; outra rev lá = conflito).
create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  rev bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint saves_tamanho check (pg_column_size(data) < 2000000)
);

alter table public.saves enable row level security;

-- Cada um só vê e só mexe no próprio save.
drop policy if exists "dono le" on public.saves;
create policy "dono le" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "dono cria" on public.saves;
create policy "dono cria" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "dono grava" on public.saves;
create policy "dono grava" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- APAGAR CONTA (a Play Store exige): apaga o login e, em cascata, o save.
create or replace function public.delete_me()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sem sessão';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
