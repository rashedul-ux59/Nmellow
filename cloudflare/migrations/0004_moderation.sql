-- Grants are not profile types, subscriptions, CMS roles, or public API fields.
CREATE TABLE social_staff (
  member_id TEXT PRIMARY KEY REFERENCES members(auth_id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('reviewer', 'moderator')),
  granted_at INTEGER NOT NULL
);

CREATE TABLE post_reports (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN (
    'Topic Mismatch', 'Spam', 'Harassment or Bullying', 'Hate or Discrimination',
    'Violence or Dangerous Content', 'Scam or Fraud', 'Inappropriate Content',
    'False or Misleading Information', 'Copyright or Intellectual Property', 'Other'
  )),
  details TEXT NOT NULL CHECK (json_valid(details) AND json_type(details) = 'object'),
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'dismissed', 'actioned')),
  created_at INTEGER NOT NULL,
  decided_at INTEGER,
  UNIQUE (post_id, reporter_id),
  CHECK ((state = 'pending' AND decided_at IS NULL) OR (state <> 'pending' AND decided_at IS NOT NULL))
);
CREATE INDEX post_reports_queue ON post_reports(state, created_at DESC, id DESC);
CREATE INDEX post_reports_reporter ON post_reports(reporter_id, created_at DESC, id DESC);

CREATE TABLE report_images (
  report_id TEXT NOT NULL REFERENCES post_reports(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot GLOB 'evidence-[1-3]'),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (report_id, slot)
);
CREATE TRIGGER report_image_added AFTER INSERT ON report_images BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
END;
CREATE TRIGGER report_image_replaced AFTER UPDATE OF object_key ON report_images
WHEN OLD.object_key <> NEW.object_key BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
CREATE TRIGGER report_image_removed AFTER DELETE ON report_images BEGIN
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;

CREATE TABLE social_decisions (
  id TEXT PRIMARY KEY NOT NULL,
  report_id TEXT REFERENCES post_reports(id) ON DELETE SET NULL,
  post_id TEXT REFERENCES feed_posts(id) ON DELETE SET NULL,
  actor_public_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('dismiss', 'remove', 'restore')),
  rationale TEXT NOT NULL CHECK (length(trim(rationale)) BETWEEN 1 AND 500),
  created_at INTEGER NOT NULL
);
CREATE INDEX social_decisions_report ON social_decisions(report_id, created_at DESC, id DESC);
CREATE INDEX social_decisions_post ON social_decisions(post_id, created_at DESC, id DESC);

CREATE TRIGGER social_decisions_apply AFTER INSERT ON social_decisions BEGIN
  UPDATE feed_posts SET moderated_at = NEW.created_at, revision = revision + 1
    WHERE id = NEW.post_id AND NEW.action = 'remove';
  UPDATE feed_posts SET moderated_at = NULL, revision = revision + 1
    WHERE id = NEW.post_id AND NEW.action = 'restore';
  UPDATE post_reports SET state = 'dismissed', decided_at = NEW.created_at
    WHERE id = NEW.report_id AND NEW.action = 'dismiss';
  UPDATE post_reports SET state = 'actioned', decided_at = NEW.created_at
    WHERE post_id = NEW.post_id AND state = 'pending' AND NEW.action = 'remove';
END;
