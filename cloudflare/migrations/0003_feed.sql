CREATE TABLE member_connections (
  low_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  high_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  accepted_at INTEGER,
  PRIMARY KEY (low_id, high_id),
  CHECK (low_id < high_id AND requested_by IN (low_id, high_id)),
  CHECK (accepted_at IS NULL OR accepted_at >= created_at)
);
CREATE INDEX connections_high ON member_connections(high_id, low_id);
CREATE TRIGGER blocks_remove_connections AFTER INSERT ON member_blocks BEGIN
  DELETE FROM member_connections WHERE low_id = min(NEW.actor_id, NEW.target_id)
    AND high_id = max(NEW.actor_id, NEW.target_id);
END;

CREATE TABLE feed_posts (
  id TEXT PRIMARY KEY NOT NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('Post', 'Question', 'Poll', 'Event', 'Showcase', 'Help / Support', 'Fundraiser', 'Announcement')),
  audience TEXT NOT NULL CHECK (audience IN ('Public', 'Connections', 'Only me')),
  title TEXT NOT NULL CHECK (length(title) <= 180),
  body TEXT NOT NULL CHECK (length(body) <= 4000),
  topics TEXT NOT NULL CHECK (json_valid(topics) AND json_type(topics) = 'array' AND json_array_length(topics) BETWEEN 1 AND 3),
  details TEXT NOT NULL CHECK (json_valid(details) AND json_type(details) = 'object'),
  state TEXT NOT NULL CHECK (
    (type = 'Fundraiser' AND state = 'draft' AND audience = 'Only me') OR
    (type <> 'Fundraiser' AND state = 'published')
  ),
  ends_at INTEGER,
  moderated_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK (type NOT IN ('Poll', 'Event') OR ends_at IS NOT NULL)
);
CREATE INDEX feed_recent ON feed_posts(created_at DESC, id DESC);
CREATE INDEX feed_author ON feed_posts(profile_id, created_at DESC, id DESC);
CREATE INDEX feed_type ON feed_posts(type, created_at DESC, id DESC);

CREATE TABLE feed_topics (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  topic_id TEXT NOT NULL,
  PRIMARY KEY (post_id, topic_id)
);
CREATE INDEX feed_topic_lookup ON feed_topics(topic_id, post_id);

CREATE VIRTUAL TABLE feed_search USING fts5(title, body);
CREATE TRIGGER feed_index_insert AFTER INSERT ON feed_posts BEGIN
  INSERT INTO feed_search(rowid, title, body) VALUES (NEW.rowid, NEW.title, NEW.body);
  INSERT INTO feed_topics(post_id, topic_id) SELECT NEW.id, json_extract(value, '$.id') FROM json_each(NEW.topics);
END;
CREATE TRIGGER feed_index_text AFTER UPDATE OF title, body ON feed_posts
WHEN OLD.title <> NEW.title OR OLD.body <> NEW.body BEGIN
  UPDATE feed_search SET title = NEW.title, body = NEW.body WHERE rowid = NEW.rowid;
END;
CREATE TRIGGER feed_index_topics AFTER UPDATE OF topics ON feed_posts WHEN OLD.topics <> NEW.topics BEGIN
  DELETE FROM feed_topics WHERE post_id = NEW.id;
  INSERT INTO feed_topics(post_id, topic_id) SELECT NEW.id, json_extract(value, '$.id') FROM json_each(NEW.topics);
END;
CREATE TRIGGER feed_index_delete AFTER DELETE ON feed_posts BEGIN
  DELETE FROM feed_search WHERE rowid = OLD.rowid;
END;

CREATE TABLE feed_reactions (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('Like', 'Love', 'Helpful', 'Insightful', 'Funny')),
  PRIMARY KEY (post_id, member_id)
);
CREATE INDEX feed_member_reactions ON feed_reactions(member_id, post_id);

CREATE TABLE feed_marks (
  member_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('bookmark', 'hidden')),
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  PRIMARY KEY (member_id, kind, post_id)
);
CREATE INDEX feed_post_marks ON feed_marks(post_id);

CREATE UNIQUE INDEX profiles_id_owner ON profiles(id, owner_id);
CREATE TABLE feed_reposts (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  PRIMARY KEY (post_id, member_id),
  FOREIGN KEY (profile_id, member_id) REFERENCES profiles(id, owner_id) ON DELETE CASCADE
);
CREATE INDEX feed_repost_profile ON feed_reposts(profile_id, member_id, post_id);

CREATE TABLE feed_comments (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  parent_id TEXT,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 2000),
  moderated_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (post_id, id),
  FOREIGN KEY (post_id, parent_id) REFERENCES feed_comments(post_id, id) ON DELETE CASCADE,
  CHECK (parent_id IS NOT id)
);
CREATE INDEX feed_comment_thread ON feed_comments(post_id, parent_id, created_at DESC, id DESC);
CREATE INDEX feed_comment_author ON feed_comments(profile_id);
CREATE TRIGGER feed_reply_depth BEFORE INSERT ON feed_comments
WHEN NEW.parent_id IS NOT NULL AND EXISTS (
  SELECT 1 FROM feed_comments WHERE post_id = NEW.post_id AND id = NEW.parent_id AND parent_id IS NOT NULL
) BEGIN
  SELECT RAISE(ABORT, 'Replies must be attached to a top-level discussion');
END;

CREATE TABLE feed_ballots (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  choices TEXT NOT NULL CHECK (json_valid(choices) AND json_type(choices) = 'array' AND json_array_length(choices) BETWEEN 1 AND 6),
  PRIMARY KEY (post_id, member_id)
);
CREATE INDEX feed_member_ballots ON feed_ballots(member_id, post_id);

CREATE TABLE feed_rsvps (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('interested', 'going')),
  PRIMARY KEY (post_id, member_id)
);
CREATE INDEX feed_member_rsvps ON feed_rsvps(member_id, post_id);

CREATE TABLE feed_images (
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot = 'cover' OR slot GLOB 'gallery-[1-8]' OR slot GLOB 'option-[1-6]'),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (post_id, slot)
);
CREATE TRIGGER feed_image_added AFTER INSERT ON feed_images BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
END;
CREATE TRIGGER feed_image_replaced AFTER UPDATE OF object_key ON feed_images
WHEN OLD.object_key <> NEW.object_key BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
CREATE TRIGGER feed_image_removed AFTER DELETE ON feed_images BEGIN
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
