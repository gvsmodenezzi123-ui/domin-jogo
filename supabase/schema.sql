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

-- Versão 4.1: o CÓDIGO DO SAVE. Cada save ganha um código de 16 letras e números (aleatório); com ele
-- outro aparelho traz o progresso para a conta dele (o save sai da conta de lá).
alter table public.saves add column if not exists code text unique
  default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

create or replace function public.claim_save(p_code text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.saves%rowtype;
begin
  if auth.uid() is null then
    raise exception 'sem sessão';
  end if;
  select * into r from public.saves where code = upper(p_code);
  if not found then
    return null;
  end if;
  if r.user_id <> auth.uid() then
    delete from public.saves where user_id = auth.uid();
    update public.saves set user_id = auth.uid(), rev = r.rev + 1, updated_at = now() where code = r.code;
    r.rev := r.rev + 1;
  end if;
  return json_build_object('data', r.data, 'rev', r.rev, 'code', r.code);
end;
$$;

revoke all on function public.claim_save(text) from public, anon;
grant execute on function public.claim_save(text) to authenticated;
