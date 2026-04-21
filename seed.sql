-- Run this SQL in Supabase SQL Editor to seed turf data
-- Go to: Supabase Dashboard → SQL Editor → New Query → Paste this → Run

INSERT INTO turfs (name, location, price_per_hour) VALUES
  ('Green Arena', 'Andheri West, Mumbai', 800),
  ('Kick Zone', 'Bandra East, Mumbai', 950),
  ('Goal Rush Turf', 'Powai, Mumbai', 700),
  ('Elite Soccer Ground', 'Thane West, Mumbai', 1100),
  ('Urban Pitch', 'Kurla, Mumbai', 600)
ON CONFLICT DO NOTHING;
