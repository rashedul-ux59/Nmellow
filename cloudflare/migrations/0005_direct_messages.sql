CREATE TABLE messaging_preferences (
  member_id TEXT PRIMARY KEY REFERENCES members(auth_id) ON DELETE CASCADE,
  who_can_message TEXT NOT NULL CHECK (who_can_message IN ('Everyone', 'Connections', 'No one')),
  who_can_request TEXT NOT NULL CHECK (who_can_request IN ('Everyone', 'People you follow', 'No one')),
  active_status INTEGER NOT NULL CHECK (active_status IN (0, 1)),
  read_receipts INTEGER NOT NULL CHECK (read_receipts IN (0, 1)),
  notify_messages INTEGER NOT NULL CHECK (notify_messages IN (0, 1)),
  notify_requests INTEGER NOT NULL CHECK (notify_requests IN (0, 1))
);

CREATE TABLE dm_threads (
  id TEXT PRIMARY KEY NOT NULL,
  low_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  high_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  initiated_by TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending', 'active', 'declined')),
  created_at INTEGER NOT NULL,
  last_activity_at INTEGER NOT NULL,
  UNIQUE (low_id, high_id),
  CHECK (low_id < high_id AND initiated_by IN (low_id, high_id))
);
CREATE INDEX dm_threads_low ON dm_threads(low_id, last_activity_at DESC, id DESC);
CREATE INDEX dm_threads_high ON dm_threads(high_id, last_activity_at DESC, id DESC);

CREATE TABLE dm_viewers (
  thread_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES members(auth_id) ON DELETE CASCADE,
  read_through INTEGER NOT NULL DEFAULT 0 CHECK (read_through >= 0),
  cleared_through INTEGER NOT NULL DEFAULT 0 CHECK (cleared_through >= 0),
  muted INTEGER NOT NULL DEFAULT 0 CHECK (muted IN (0, 1)),
  PRIMARY KEY (thread_id, member_id)
);
CREATE INDEX dm_viewers_member ON dm_viewers(member_id, thread_id);

CREATE TABLE dm_messages (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  thread_id TEXT NOT NULL REFERENCES dm_threads(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 4000),
  created_at INTEGER NOT NULL,
  UNIQUE (thread_id, sender_id, request_id),
  FOREIGN KEY (thread_id, sender_id) REFERENCES dm_viewers(thread_id, member_id) ON DELETE CASCADE
);
CREATE INDEX dm_messages_thread ON dm_messages(thread_id, seq DESC);
CREATE INDEX dm_messages_time ON dm_messages(thread_id, created_at DESC, id DESC);

CREATE TABLE dm_images (
  message_id TEXT NOT NULL REFERENCES dm_messages(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot GLOB 'image-[1-3]'),
  object_key TEXT NOT NULL UNIQUE,
  PRIMARY KEY (message_id, slot)
);
CREATE TRIGGER dm_image_added AFTER INSERT ON dm_images BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
END;
CREATE TRIGGER dm_image_replaced AFTER UPDATE OF object_key ON dm_images
WHEN OLD.object_key <> NEW.object_key BEGIN
  DELETE FROM media_cleanup WHERE object_key = NEW.object_key;
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;
CREATE TRIGGER dm_image_removed AFTER DELETE ON dm_images BEGIN
  INSERT INTO media_cleanup (object_key, not_before) VALUES (OLD.object_key, unixepoch() * 1000);
END;

CREATE TABLE inbox_notifications (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('message', 'message_request')),
  recipient_id TEXT NOT NULL,
  thread_id TEXT NOT NULL,
  message_id TEXT REFERENCES dm_messages(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  read_at INTEGER,
  FOREIGN KEY (thread_id, recipient_id) REFERENCES dm_viewers(thread_id, member_id) ON DELETE CASCADE,
  CHECK ((kind = 'message') = (message_id IS NOT NULL))
);
CREATE INDEX inbox_notifications_recipient ON inbox_notifications(recipient_id, created_at DESC, id DESC);
CREATE INDEX inbox_notifications_thread ON inbox_notifications(thread_id, recipient_id);
CREATE INDEX inbox_notifications_message ON inbox_notifications(message_id);

CREATE TRIGGER dm_thread_created AFTER INSERT ON dm_threads BEGIN
  INSERT INTO dm_viewers (thread_id, member_id) VALUES (NEW.id, NEW.low_id), (NEW.id, NEW.high_id);
  INSERT INTO inbox_notifications (id, kind, recipient_id, thread_id, created_at)
    SELECT NEW.id, 'message_request', v.member_id, NEW.id, NEW.created_at
    FROM dm_viewers v LEFT JOIN messaging_preferences pref ON pref.member_id = v.member_id
    WHERE v.thread_id = NEW.id AND v.member_id <> NEW.initiated_by AND NEW.state = 'pending'
      AND coalesce(pref.notify_requests, 1) = 1;
END;
CREATE TRIGGER dm_message_created AFTER INSERT ON dm_messages BEGIN
  UPDATE dm_threads SET last_activity_at = max(last_activity_at, NEW.created_at) WHERE id = NEW.thread_id;
  INSERT INTO inbox_notifications (id, kind, recipient_id, thread_id, message_id, created_at)
    SELECT NEW.id, 'message', v.member_id, NEW.thread_id, NEW.id, NEW.created_at
    FROM dm_viewers v LEFT JOIN messaging_preferences pref ON pref.member_id = v.member_id
    WHERE v.thread_id = NEW.thread_id AND v.member_id <> NEW.sender_id AND v.muted = 0
      AND coalesce(pref.notify_messages, 1) = 1;
END;
CREATE TRIGGER dm_clear_notifications AFTER UPDATE OF read_through ON dm_viewers
WHEN NEW.read_through > OLD.read_through BEGIN
  UPDATE inbox_notifications SET read_at = unixepoch() * 1000
    WHERE thread_id = NEW.thread_id AND recipient_id = NEW.member_id AND read_at IS NULL
      AND message_id IN (SELECT id FROM dm_messages WHERE thread_id = NEW.thread_id AND seq <= NEW.read_through);
END;
