-- Run this in Supabase Dashboard → SQL Editor → New Query → Run

-- 1. Add start_time to matches (stores the match time slot)
ALTER TABLE matches ADD COLUMN IF NOT EXISTS start_time timestamptz;

-- 2. Unique constraint on match_players to prevent duplicate joins
ALTER TABLE match_players 
  DROP CONSTRAINT IF EXISTS match_players_match_user_unique,
  ADD CONSTRAINT match_players_match_user_unique UNIQUE (match_id, user_id);

-- 3. Unique constraint on waitlist to prevent duplicate entries
ALTER TABLE waitlist
  DROP CONSTRAINT IF EXISTS waitlist_match_user_unique,
  ADD CONSTRAINT waitlist_match_user_unique UNIQUE (match_id, user_id);
