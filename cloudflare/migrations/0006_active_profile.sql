-- Selection is an account preference, not a new authorization grant.
-- Reuse the (id, owner_id) unique index from 0003_feed.sql to enforce ownership.
CREATE TABLE active_profiles (
  owner_id TEXT PRIMARY KEY NOT NULL,
  profile_id TEXT NOT NULL,
  FOREIGN KEY (profile_id, owner_id) REFERENCES profiles(id, owner_id) ON DELETE CASCADE
);
