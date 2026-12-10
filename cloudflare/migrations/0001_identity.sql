-- Better Auth's SQLite tables. This migration targets the new D1 database,
-- not Payload. Apply with Wrangler before starting the Worker.
CREATE TABLE "user" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL COLLATE NOCASE UNIQUE,
  "emailVerified" INTEGER NOT NULL DEFAULT 0 CHECK ("emailVerified" IN (0, 1)),
  "image" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE TABLE "session" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "expiresAt" TEXT NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);
CREATE INDEX sessions_user ON "session"("userId");
CREATE INDEX sessions_expiry ON "session"("expiresAt");

CREATE TABLE "account" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TEXT,
  "refreshTokenExpiresAt" TEXT,
  "scope" TEXT,
  "password" TEXT,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL,
  UNIQUE ("providerId", "accountId")
);
CREATE INDEX accounts_user ON "account"("userId");

CREATE TABLE "verification" (
  "id" TEXT PRIMARY KEY NOT NULL,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);
CREATE INDEX verifications_identifier ON "verification"("identifier");
CREATE INDEX verifications_expiry ON "verification"("expiresAt");

CREATE TABLE members (
  serial INTEGER PRIMARY KEY AUTOINCREMENT CHECK (serial > 0),
  auth_id TEXT NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
  public_id TEXT GENERATED ALWAYS AS ('NM-' || printf('%06d', serial)) STORED UNIQUE
);

-- This service only creates users after email ownership is proven. Fail closed
-- if an unverified signup path is accidentally enabled in the future.
CREATE TRIGGER users_require_verified_email BEFORE INSERT ON "user"
WHEN NEW.emailVerified <> 1 BEGIN
  SELECT RAISE(ABORT, 'Email ownership must be verified');
END;

-- A user insert and public ID allocation commit or roll back together.
CREATE TRIGGER members_allocate AFTER INSERT ON "user" BEGIN
  INSERT INTO members (auth_id) VALUES (NEW.id);
END;

CREATE TRIGGER members_identity_immutable BEFORE UPDATE OF serial, auth_id ON members BEGIN
  SELECT RAISE(ABORT, 'Member identity is immutable');
END;

CREATE TRIGGER users_retire_codes AFTER DELETE ON "user" BEGIN
  DELETE FROM "verification"
  WHERE identifier IN ('sign-in-otp-' || OLD.email, 'forget-password-otp-' || OLD.email);
END;

CREATE TRIGGER credential_password_changed AFTER UPDATE OF password ON "account"
WHEN NEW.providerId = 'credential' AND OLD.password IS NOT NEW.password BEGIN
  DELETE FROM "session" WHERE userId = NEW.userId;
END;

CREATE TABLE auth_budget (
  budget_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL CHECK (count > 0),
  expires_at INTEGER NOT NULL
);
CREATE INDEX auth_budget_expiry ON auth_budget(expires_at);
