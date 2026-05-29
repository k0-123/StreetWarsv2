# StreetWars — Full PostgreSQL Schema

> **Note:** The actual database uses Neon PostgreSQL (not Supabase).  
> RLS and Realtime sections apply only when using Supabase.  
> Copy the SQL below into your Supabase SQL editor or Neon console.

---

## Tables

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users
CREATE TABLE IF NOT EXISTS public.sw_users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username        text UNIQUE NOT NULL,
  display_name    text NOT NULL,
  phone           text,
  pin_hash        text,
  territory_color text DEFAULT '#2563EB',
  color_name      text DEFAULT 'Cobalt',
  total_blocks    integer DEFAULT 0,
  total_miles     double precision DEFAULT 0,
  total_runs      integer DEFAULT 0,
  total_xp        integer DEFAULT 0,
  sw_level        integer DEFAULT 1,
  crew_id         uuid,
  expo_push_token text,
  city            text DEFAULT 'jaipur',
  created_at      timestamptz DEFAULT now(),
  last_active_at  timestamptz DEFAULT now()
);

-- Territory blocks
CREATE TABLE IF NOT EXISTS public.blocks (
  cell_id          text PRIMARY KEY,
  owner_id         uuid REFERENCES public.sw_users(id) ON DELETE SET NULL,
  owner_color      text,
  owner_username   text,
  block_level      integer DEFAULT 1,
  run_count        integer DEFAULT 1,
  claimed_at       timestamptz DEFAULT now(),
  last_defended_at timestamptz DEFAULT now(),
  city             text DEFAULT 'jaipur',
  is_landmark      boolean DEFAULT false,
  landmark_name    text,
  lat_center       double precision,
  lng_center       double precision
);

-- Runs
CREATE TABLE IF NOT EXISTS public.sw_runs (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid REFERENCES public.sw_users(id) ON DELETE CASCADE,
  username           text,
  user_color         text,
  started_at         timestamptz DEFAULT now(),
  ended_at           timestamptz DEFAULT now(),
  distance_miles     double precision DEFAULT 0,
  duration_seconds   integer DEFAULT 0,
  blocks_claimed     integer DEFAULT 0,
  blocks_conquered   integer DEFAULT 0,
  blocks_defended    integer DEFAULT 0,
  cell_ids_claimed   text[] DEFAULT '{}',
  cell_ids_conquered text[] DEFAULT '{}',
  xp_earned          integer DEFAULT 0,
  route              jsonb DEFAULT '[]',
  city               text DEFAULT 'jaipur'
);

-- Crews
CREATE TABLE IF NOT EXISTS public.crews (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text UNIQUE NOT NULL,
  tag           text NOT NULL,
  color         text DEFAULT '#2563EB' NOT NULL,
  leader_id     uuid REFERENCES public.sw_users(id) ON DELETE SET NULL,
  member_ids    uuid[] DEFAULT '{}',
  total_blocks  integer DEFAULT 0,
  weekly_blocks integer DEFAULT 0,
  city          text DEFAULT 'jaipur',
  invite_code   text UNIQUE NOT NULL,
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE public.sw_users
  ADD CONSTRAINT sw_users_crew_id_fkey
  FOREIGN KEY (crew_id) REFERENCES public.crews(id) ON DELETE SET NULL;

-- Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_user_id    uuid REFERENCES public.sw_users(id) ON DELETE CASCADE,
  from_user_id  uuid REFERENCES public.sw_users(id) ON DELETE SET NULL,
  from_username text,
  from_color    text,
  type          text NOT NULL,
  cell_id       text,
  landmark_name text,
  message       text,
  read          boolean DEFAULT false,
  created_at    timestamptz DEFAULT now()
);

-- Bounties
CREATE TABLE IF NOT EXISTS public.bounties (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cell_id            text NOT NULL,
  placed_by_user_id  uuid REFERENCES public.sw_users(id) ON DELETE CASCADE,
  placed_by_username text,
  xp_cost            integer DEFAULT 50,
  xp_reward          integer DEFAULT 150,
  expires_at         timestamptz DEFAULT (now() + interval '72 hours'),
  claimed            boolean DEFAULT false,
  claimed_by_id      uuid REFERENCES public.sw_users(id) ON DELETE SET NULL,
  created_at         timestamptz DEFAULT now()
);

-- Landmarks
CREATE TABLE IF NOT EXISTS public.landmarks (
  id             text PRIMARY KEY,
  name           text NOT NULL,
  title          text NOT NULL,
  cell_id        text NOT NULL UNIQUE,
  lat            double precision NOT NULL,
  lng            double precision NOT NULL,
  owner_id       uuid REFERENCES public.sw_users(id) ON DELETE SET NULL,
  owner_username text,
  owner_color    text
);
```

---

## Indexes

```sql
CREATE INDEX IF NOT EXISTS idx_blocks_owner  ON public.blocks(owner_id);
CREATE INDEX IF NOT EXISTS idx_blocks_city   ON public.blocks(city);
CREATE INDEX IF NOT EXISTS idx_sw_runs_user  ON public.sw_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_sw_runs_ended ON public.sw_runs(ended_at DESC);
CREATE INDEX IF NOT EXISTS idx_sw_runs_ghost ON public.sw_runs(ended_at DESC, city);
CREATE INDEX IF NOT EXISTS idx_notifs_user   ON public.notifications(to_user_id, read);
CREATE INDEX IF NOT EXISTS idx_bounties_cell ON public.bounties(cell_id, claimed);
CREATE INDEX IF NOT EXISTS idx_users_city    ON public.sw_users(city, total_blocks DESC);
CREATE INDEX IF NOT EXISTS idx_users_active  ON public.sw_users(last_active_at DESC);
```

---

## Supabase Realtime

```sql
-- Run in Supabase SQL editor (requires owner/superuser)
ALTER PUBLICATION supabase_realtime ADD TABLE public.blocks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
```

---

## Row Level Security (Supabase only)

```sql
ALTER TABLE public.sw_users     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sw_runs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crews         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bounties      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landmarks     ENABLE ROW LEVEL SECURITY;

-- sw_users
CREATE POLICY "read_users"   ON public.sw_users FOR SELECT USING (true);
CREATE POLICY "update_self"  ON public.sw_users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "insert_user"  ON public.sw_users FOR INSERT WITH CHECK (true);

-- blocks
CREATE POLICY "read_blocks"   ON public.blocks FOR SELECT USING (true);
CREATE POLICY "insert_blocks" ON public.blocks FOR INSERT WITH CHECK (true);
CREATE POLICY "update_blocks" ON public.blocks FOR UPDATE USING (true);

-- sw_runs
CREATE POLICY "read_own_runs"   ON public.sw_runs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "insert_own_runs" ON public.sw_runs FOR INSERT WITH CHECK (true);

-- notifications
CREATE POLICY "read_own_notifs"   ON public.notifications FOR SELECT USING (auth.uid() = to_user_id);
CREATE POLICY "update_own_notifs" ON public.notifications FOR UPDATE USING (auth.uid() = to_user_id);
CREATE POLICY "insert_notifs"     ON public.notifications FOR INSERT WITH CHECK (true);

-- crews
CREATE POLICY "read_crews"   ON public.crews FOR SELECT USING (true);
CREATE POLICY "insert_crews" ON public.crews FOR INSERT WITH CHECK (true);
CREATE POLICY "update_crews" ON public.crews FOR UPDATE USING (true);

-- bounties
CREATE POLICY "read_bounties"   ON public.bounties FOR SELECT USING (true);
CREATE POLICY "insert_bounties" ON public.bounties FOR INSERT WITH CHECK (true);
CREATE POLICY "update_bounties" ON public.bounties FOR UPDATE USING (true);

-- landmarks
CREATE POLICY "read_landmarks"   ON public.landmarks FOR SELECT USING (true);
CREATE POLICY "update_landmarks" ON public.landmarks FOR UPDATE USING (true);
```

---

## Landmark Seed Data

Cell IDs match `hexUtils.js` `JAIPUR_LANDMARKS` exactly.

```sql
INSERT INTO public.landmarks (id, name, title, cell_id, lat, lng, owner_id, owner_username, owner_color)
VALUES
  ('hawa_mahal',    'Hawa Mahal',     'Keeper of the Pink City',  '19942_46793', 26.9239, 75.8267, NULL, NULL, NULL),
  ('amber_fort',    'Amber Fort',     'Lord of Amber',            '19989_46846', 26.9855, 75.8513, NULL, NULL, NULL),
  ('city_palace',   'City Palace',    'Ruler of the Walled City', '19944_46790', 26.9255, 75.8235, NULL, NULL, NULL),
  ('jantar_mantar', 'Jantar Mantar',  'Master of the Stars',      '19943_46791', 26.9248, 75.8243, NULL, NULL, NULL),
  ('nahargarh',     'Nahargarh Fort', 'Guardian of the Hills',    '19957_46783', 26.9433, 75.8150, NULL, NULL, NULL),
  ('albert_hall',   'Albert Hall',    'Curator of the City',      '19932_46788', 26.9115, 75.8194, NULL, NULL, NULL),
  ('mi_road',       'MI Road',        'King of MI Road',          '19937_46781', 26.9175, 75.8111, NULL, NULL, NULL),
  ('johri_bazaar',  'Johri Bazaar',   'Lord of the Jewels',       '19941_46793', 26.9217, 75.8268, NULL, NULL, NULL),
  ('birla_mandir',  'Birla Mandir',   'Guardian of the Temple',   '19925_46781', 26.8998, 75.8111, NULL, NULL, NULL),
  ('jal_mahal',     'Jal Mahal',      'King of the Lake Palace',  '19963_46845', 26.9516, 75.8498, NULL, NULL, NULL)
ON CONFLICT (id) DO NOTHING;
```

---

## app.json — Background Location (add manually)

```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "NSLocationAlwaysAndWhenInUseUsageDescription": "StreetWars tracks your GPS during runs to claim territory blocks in Jaipur.",
        "NSLocationWhenInUseUsageDescription": "StreetWars uses your location to track runs and claim blocks."
      },
      "UIBackgroundModes": ["location"]
    },
    "android": {
      "permissions": [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_LOCATION"
      ]
    }
  }
}
```
