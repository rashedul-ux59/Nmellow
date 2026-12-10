CREATE TABLE profiles (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('Personal', 'Creator', 'Business')),
  username TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (
    length(username) BETWEEN 3 AND 20 AND
    username COLLATE BINARY = lower(username) AND
    username GLOB '[a-z]*' AND username NOT GLOB '*[^a-z0-9._]*' AND
    username NOT IN ('admin', 'help', 'nmellow', 'support')
  ),
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 80),
  bio TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 2000),
  category TEXT NOT NULL DEFAULT '' CHECK (length(category) <= 100),
  links TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(links) AND json_type(links) = 'array'),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  discoverable INTEGER NOT NULL DEFAULT 1 CHECK (discoverable IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX profiles_owner ON profiles(owner_id, id);
CREATE UNIQUE INDEX profiles_one_kind ON profiles(owner_id, kind) WHERE kind IN ('Personal', 'Creator');
CREATE INDEX profiles_directory ON profiles(discoverable, visibility, username);

CREATE TABLE profile_follows (
  actor_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (actor_id, target_id),
  CHECK (actor_id <> target_id)
);
CREATE INDEX profile_followers ON profile_follows(target_id, actor_id);

-- Blocks apply to all profiles on both accounts, not just the active profile.
CREATE TABLE member_blocks (
  actor_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  target_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  PRIMARY KEY (actor_id, target_id),
  CHECK (actor_id <> target_id)
);
CREATE INDEX member_blocks_target ON member_blocks(target_id, actor_id);
CREATE TRIGGER blocks_remove_follows AFTER INSERT ON member_blocks BEGIN
  DELETE FROM profile_follows
  WHERE (actor_id IN (SELECT id FROM profiles WHERE owner_id = NEW.actor_id) AND
         target_id IN (SELECT id FROM profiles WHERE owner_id = NEW.target_id))
     OR (actor_id IN (SELECT id FROM profiles WHERE owner_id = NEW.target_id) AND
         target_id IN (SELECT id FROM profiles WHERE owner_id = NEW.actor_id));
END;

CREATE TABLE appearance_preferences (
  owner_id TEXT PRIMARY KEY REFERENCES members(auth_id) ON DELETE CASCADE,
  theme TEXT NOT NULL CHECK (theme IN ('light', 'dark', 'system')),
  reduced_motion INTEGER NOT NULL CHECK (reduced_motion IN (0, 1)),
  high_contrast INTEGER NOT NULL CHECK (high_contrast IN (0, 1)),
  readability_mode INTEGER NOT NULL CHECK (readability_mode IN (0, 1)),
  text_size TEXT NOT NULL CHECK (text_size IN ('Small', 'Default', 'Large'))
);

CREATE TABLE profile_images (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('photo', 'cover')),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (profile_id, slot)
);
CREATE TABLE media_cleanup (
  object_key TEXT PRIMARY KEY,
  not_before INTEGER NOT NULL
);
CREATE INDEX media_cleanup_ready ON media_cleanup(not_before);

-- An upload starts with a cleanup record. Promoting it releases that record;
-- removals (including cascading account deletion) enqueue the retired key.
CREATE TRIGGER profile_image_added AFTER INSERT ON profile_images BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
END;
CREATE TRIGGER profile_image_replaced AFTER UPDATE OF object_key ON profile_images
WHEN OLD.object_key <> NEW.object_key BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
CREATE TRIGGER profile_image_removed AFTER DELETE ON profile_images BEGIN
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
