-- ============================================================
-- VLOG – Supabase kurulumu
-- Supabase > SQL Editor'e komple yapıştırıp Run'la.
-- ============================================================

-- 1) Tablolar ------------------------------------------------
create table if not exists public.vip_users (
  email text primary key,
  username text not null,
  display_name text,
  bio text,
  welcome_message text,
  secret_message text
);
alter table public.vip_users enable row level security;
-- (policy yok = kimse istemciden okuyamaz; sadece my_welcome() fonksiyonu okur)

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text check (char_length(display_name) <= 40),
  bio text default '' check (char_length(bio) <= 300),
  avatar_url text,
  created_at timestamptz default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  image_path text not null,
  caption text default '' check (char_length(caption) <= 1000),
  tag text default 'gunluk' check (tag in ('doga','kombin','gunluk','yemek','diger')),
  lat double precision,
  lng double precision,
  place_name text check (char_length(place_name) <= 80),
  created_at timestamptz default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_user_idx on public.posts (user_id, created_at desc);

create table if not exists public.likes (
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

-- 2) RLS -----------------------------------------------------
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;

create policy "profiles herkes okur" on public.profiles for select using (true);
create policy "profiles kendini gunceller" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "posts herkes okur" on public.posts for select using (true);
create policy "posts kendi ekler" on public.posts for insert to authenticated with check (auth.uid() = user_id);
create policy "posts kendi siler" on public.posts for delete to authenticated using (auth.uid() = user_id);

create policy "likes herkes okur" on public.likes for select using (true);
create policy "likes kendi ekler" on public.likes for insert to authenticated with check (auth.uid() = user_id);
create policy "likes kendi siler" on public.likes for delete to authenticated using (auth.uid() = user_id);

-- 3) Yeni kullanıcı -> otomatik profil (VIP ise hazır hesap) --
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v public.vip_users%rowtype;
  base text;
  uname text;
  fullname text := new.raw_user_meta_data->>'full_name';
  avatar text := coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture');
begin
  select * into v from public.vip_users where lower(email) = lower(new.email);
  if found then
    insert into public.profiles (id, username, display_name, bio, avatar_url)
    values (new.id, v.username, coalesce(v.display_name, fullname), coalesce(v.bio, ''), avatar);
  else
    base := regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g');
    if length(base) < 3 then base := 'user'; end if;
    base := left(base, 14);
    loop
      uname := base || floor(random() * 9000 + 1000)::int;
      exit when not exists (select 1 from public.profiles where username = uname);
    end loop;
    insert into public.profiles (id, username, display_name, bio, avatar_url)
    values (new.id, uname, fullname, '', avatar);
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) VIP karşılama/sürpriz verisi (sadece giriş yapan kendi satırını görür)
create or replace function public.my_welcome()
returns json language sql security definer set search_path = public stable as $$
  select json_build_object('name', display_name, 'welcome', welcome_message, 'secret', secret_message)
  from public.vip_users
  where lower(email) = lower(auth.jwt() ->> 'email')
  limit 1;
$$;
revoke execute on function public.my_welcome() from public, anon;
grant execute on function public.my_welcome() to authenticated;

-- 5) Storage (fotoğraflar) ------------------------------------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true)
  on conflict (id) do nothing;

create policy "photos herkes okur" on storage.objects for select using (bucket_id = 'photos');
create policy "photos kendi klasorune yukler" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos kendi siler" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- 6) EGE'NİN HAZIR HESABI – bunu AYRI çalıştır (e-postayı değiştir!)
-- Ege ilk kez Google ile girdiğinde @ege hesabı hazır gelir.
-- ============================================================
-- insert into public.vip_users (email, username, display_name, bio, welcome_message, secret_message)
-- values (
--   'EGE_GMAIL_ADRESI@gmail.com',
--   'ege',
--   'Ege',
--   'Doğa, kombin, günlük hayat.',
--   'İyi ki doğdun Ege! Artık grubu rahatsız etmene gerek yok, bu sitenin tamamı senin. Fotoğraf çek, paylaş, yürüyüşlerini haritaya iğnele.',
--   'Gizli mesaj: grup sessiz kalsın diye bu siteyi yaptım, şimdi bütün spam burada. :)'
-- );
