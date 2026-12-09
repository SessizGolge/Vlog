-- ============================================================
-- SLOG – 2. sürüm veritabanı eklemeleri
-- Supabase > SQL Editor'e komple yapıştırıp Run'la. (schema.sql'den SONRA)
-- Tekrar çalıştırmak güvenlidir.
-- ============================================================

-- 0) Eski sabit etiket varsayılanı artık yok (etiketler #açıklamadan geliyor)
alter table public.posts alter column tag drop default;
alter table public.posts drop constraint if exists posts_tag_check;

-- 1) Etiketler (#) -------------------------------------------
create table if not exists public.post_tags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag text not null check (char_length(tag) between 1 and 40),
  primary key (post_id, tag)
);
create index if not exists post_tags_tag_idx on public.post_tags (tag);

alter table public.post_tags enable row level security;
drop policy if exists "post_tags herkes okur" on public.post_tags;
create policy "post_tags herkes okur" on public.post_tags for select using (true);
drop policy if exists "post_tags sahibi ekler" on public.post_tags;
create policy "post_tags sahibi ekler" on public.post_tags for insert to authenticated
  with check (exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));
drop policy if exists "post_tags sahibi siler" on public.post_tags;
create policy "post_tags sahibi siler" on public.post_tags for delete to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

-- Etiket sayacı: en çok kullanılan = en viral
create or replace view public.tag_counts as
  select tag, count(*)::int as n from public.post_tags group by tag;
grant select on public.tag_counts to anon, authenticated;

-- 2) Yorumlar ------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

alter table public.comments enable row level security;
drop policy if exists "comments herkes okur" on public.comments;
create policy "comments herkes okur" on public.comments for select using (true);
drop policy if exists "comments kendi ekler" on public.comments;
create policy "comments kendi ekler" on public.comments for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "comments sahibi veya post sahibi siler" on public.comments;
create policy "comments sahibi veya post sahibi siler" on public.comments for delete to authenticated
  using (auth.uid() = user_id
         or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

-- 3) Arkadaşlık ----------------------------------------------
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

alter table public.friendships enable row level security;
drop policy if exists "friendships taraflar okur" on public.friendships;
create policy "friendships taraflar okur" on public.friendships for select to authenticated
  using (auth.uid() in (requester, addressee));
drop policy if exists "friendships istek atar" on public.friendships;
create policy "friendships istek atar" on public.friendships for insert to authenticated
  with check (auth.uid() = requester and status = 'pending');
drop policy if exists "friendships alici kabul eder" on public.friendships;
create policy "friendships alici kabul eder" on public.friendships for update to authenticated
  using (auth.uid() = addressee) with check (auth.uid() = addressee and status = 'accepted');
drop policy if exists "friendships taraflar siler" on public.friendships;
create policy "friendships taraflar siler" on public.friendships for delete to authenticated
  using (auth.uid() in (requester, addressee));
-- Alıcı sadece status alanını değiştirebilsin
revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- 4) Mesajlar (DM) -------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references public.profiles(id) on delete cascade,
  receiver uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 1000),
  is_post boolean not null default false,
  post_id uuid references public.posts(id) on delete set null,
  created_at timestamptz default now(),
  read_at timestamptz,
  check (sender <> receiver),
  check (body <> '' or is_post)
);
create index if not exists messages_pair_idx on public.messages (sender, receiver, created_at desc);
create index if not exists messages_recv_idx on public.messages (receiver, created_at desc);

alter table public.messages enable row level security;
drop policy if exists "messages taraflar okur" on public.messages;
create policy "messages taraflar okur" on public.messages for select to authenticated
  using (auth.uid() in (sender, receiver));
drop policy if exists "messages arkadasa yazar" on public.messages;
create policy "messages arkadasa yazar" on public.messages for insert to authenticated
  with check (auth.uid() = sender and public.are_friends(sender, receiver));
drop policy if exists "messages alici okundu isaretler" on public.messages;
create policy "messages alici okundu isaretler" on public.messages for update to authenticated
  using (auth.uid() = receiver) with check (auth.uid() = receiver);
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- 5) Canlı güncelleme (mesajlar ve arkadaşlık istekleri anında gelsin)
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.friendships;
exception when others then null; end $$;
