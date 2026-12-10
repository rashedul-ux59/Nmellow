import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`admins_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`admins_sessions_order_idx\` ON \`admins_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`admins_sessions_parent_id_idx\` ON \`admins_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`admins\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`email\` text NOT NULL,
  	\`reset_password_token\` text,
  	\`reset_password_expiration\` text,
  	\`salt\` text,
  	\`hash\` text,
  	\`reset_password_requested_at\` text,
  	\`login_attempts\` numeric DEFAULT 0,
  	\`lock_until\` text
  );
  `)
  await db.run(sql`CREATE INDEX \`admins_updated_at_idx\` ON \`admins\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`admins_created_at_idx\` ON \`admins\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`admins_email_idx\` ON \`admins\` (\`email\`);`)
  await db.run(sql`CREATE TABLE \`admins_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`admins_rels_order_idx\` ON \`admins_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`admins_rels_parent_idx\` ON \`admins_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`admins_rels_path_idx\` ON \`admins_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`admins_rels_admins_id_idx\` ON \`admins_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`admins_rels_users_id_idx\` ON \`admins_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_admins_v_version_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`_uuid\` text NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_admins_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_admins_v_version_sessions_order_idx\` ON \`_admins_v_version_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_version_sessions_parent_id_idx\` ON \`_admins_v_version_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_admins_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_email\` text NOT NULL,
  	\`version_reset_password_token\` text,
  	\`version_reset_password_expiration\` text,
  	\`version_salt\` text,
  	\`version_hash\` text,
  	\`version_reset_password_requested_at\` text,
  	\`version_login_attempts\` numeric DEFAULT 0,
  	\`version_lock_until\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_admins_v_parent_idx\` ON \`_admins_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_version_version_updated_at_idx\` ON \`_admins_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_version_version_created_at_idx\` ON \`_admins_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_version_version_email_idx\` ON \`_admins_v\` (\`version_email\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_created_at_idx\` ON \`_admins_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_updated_at_idx\` ON \`_admins_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_admins_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_admins_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_admins_v_rels_order_idx\` ON \`_admins_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_rels_parent_idx\` ON \`_admins_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_rels_path_idx\` ON \`_admins_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_rels_admins_id_idx\` ON \`_admins_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_admins_v_rels_users_id_idx\` ON \`_admins_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`media\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`owner_id\` text(36),
  	\`audience\` text DEFAULT 'only-me',
  	\`alt\` text NOT NULL,
  	\`_h_folders_id\` text(36),
  	\`prefix\` text DEFAULT '',
  	\`_objectkey\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`original_filename\` text,
  	\`original_url\` text,
  	\`original_mime_type\` text,
  	\`original_filesize\` numeric,
  	\`original_width\` numeric,
  	\`original_height\` numeric,
  	\`original_prefix\` text,
  	\`original__objectkey\` text,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric,
  	FOREIGN KEY (\`owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_h_folders_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`media_owner_idx\` ON \`media\` (\`owner_id\`);`)
  await db.run(sql`CREATE INDEX \`media__h_folders_idx\` ON \`media\` (\`_h_folders_id\`);`)
  await db.run(sql`CREATE INDEX \`media_updated_at_idx\` ON \`media\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`media_created_at_idx\` ON \`media\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`media_filename_idx\` ON \`media\` (\`filename\`);`)
  await db.run(sql`CREATE INDEX \`media_original_original_filename_idx\` ON \`media\` (\`original_filename\`);`)
  await db.run(sql`CREATE TABLE \`media_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`prof_id\` text(36),
  	\`tags_id\` text(36),
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`prof_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`media_rels_order_idx\` ON \`media_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_parent_idx\` ON \`media_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_path_idx\` ON \`media_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_prof_id_idx\` ON \`media_rels\` (\`prof_id\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_tags_id_idx\` ON \`media_rels\` (\`tags_id\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_admins_id_idx\` ON \`media_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`media_rels_users_id_idx\` ON \`media_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_media_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_owner_id\` text(36),
  	\`version_audience\` text DEFAULT 'only-me',
  	\`version_alt\` text NOT NULL,
  	\`version__h_folders_id\` text(36),
  	\`version_prefix\` text DEFAULT '',
  	\`version__objectkey\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_url\` text,
  	\`version_thumbnail_u_r_l\` text,
  	\`version_filename\` text,
  	\`version_mime_type\` text,
  	\`version_filesize\` numeric,
  	\`version_width\` numeric,
  	\`version_height\` numeric,
  	\`version_original_filename\` text,
  	\`version_original_url\` text,
  	\`version_original_mime_type\` text,
  	\`version_original_filesize\` numeric,
  	\`version_original_width\` numeric,
  	\`version_original_height\` numeric,
  	\`version_original_prefix\` text,
  	\`version_original__objectkey\` text,
  	\`version_focal_x\` numeric,
  	\`version_focal_y\` numeric,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version__h_folders_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_media_v_parent_idx\` ON \`_media_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_version_owner_idx\` ON \`_media_v\` (\`version_owner_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_version__h_folders_idx\` ON \`_media_v\` (\`version__h_folders_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_version_updated_at_idx\` ON \`_media_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_version_created_at_idx\` ON \`_media_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_version_filename_idx\` ON \`_media_v\` (\`version_filename\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_version_original_version_original_filename_idx\` ON \`_media_v\` (\`version_original_filename\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_created_at_idx\` ON \`_media_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_updated_at_idx\` ON \`_media_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_media_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`prof_id\` text(36),
  	\`tags_id\` text(36),
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_media_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`prof_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_media_v_rels_order_idx\` ON \`_media_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_parent_idx\` ON \`_media_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_path_idx\` ON \`_media_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_prof_id_idx\` ON \`_media_v_rels\` (\`prof_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_tags_id_idx\` ON \`_media_v_rels\` (\`tags_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_admins_id_idx\` ON \`_media_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_media_v_rels_users_id_idx\` ON \`_media_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`folders\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`_h_folders_id\` text(36),
  	\`name\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`_h_folders_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`folders__h_folders_idx\` ON \`folders\` (\`_h_folders_id\`);`)
  await db.run(sql`CREATE INDEX \`folders_updated_at_idx\` ON \`folders\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`folders_created_at_idx\` ON \`folders\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`folders_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`folders_rels_order_idx\` ON \`folders_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`folders_rels_parent_idx\` ON \`folders_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`folders_rels_path_idx\` ON \`folders_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`folders_rels_admins_id_idx\` ON \`folders_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`folders_rels_users_id_idx\` ON \`folders_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_folders_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version__h_folders_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version__h_folders_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_folders_v_parent_idx\` ON \`_folders_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_version_version__h_folders_idx\` ON \`_folders_v\` (\`version__h_folders_id\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_version_version_updated_at_idx\` ON \`_folders_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_version_version_created_at_idx\` ON \`_folders_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_created_at_idx\` ON \`_folders_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_updated_at_idx\` ON \`_folders_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_folders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_folders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_folders_v_rels_order_idx\` ON \`_folders_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_rels_parent_idx\` ON \`_folders_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_rels_path_idx\` ON \`_folders_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_rels_admins_id_idx\` ON \`_folders_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_folders_v_rels_users_id_idx\` ON \`_folders_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`tags\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`_h_tags_id\` text(36),
  	\`name\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`_h_tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`tags__h_tags_idx\` ON \`tags\` (\`_h_tags_id\`);`)
  await db.run(sql`CREATE INDEX \`tags_updated_at_idx\` ON \`tags\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`tags_created_at_idx\` ON \`tags\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`tags_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`tags_rels_order_idx\` ON \`tags_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`tags_rels_parent_idx\` ON \`tags_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`tags_rels_path_idx\` ON \`tags_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`tags_rels_admins_id_idx\` ON \`tags_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`tags_rels_users_id_idx\` ON \`tags_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_tags_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version__h_tags_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version__h_tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_tags_v_parent_idx\` ON \`_tags_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_version_version__h_tags_idx\` ON \`_tags_v\` (\`version__h_tags_id\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_version_version_updated_at_idx\` ON \`_tags_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_version_version_created_at_idx\` ON \`_tags_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_created_at_idx\` ON \`_tags_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_updated_at_idx\` ON \`_tags_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_tags_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_tags_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_tags_v_rels_order_idx\` ON \`_tags_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_rels_parent_idx\` ON \`_tags_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_rels_path_idx\` ON \`_tags_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_rels_admins_id_idx\` ON \`_tags_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_tags_v_rels_users_id_idx\` ON \`_tags_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`posts\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`content\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`posts_updated_at_idx\` ON \`posts\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`posts_created_at_idx\` ON \`posts\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`posts_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`posts_rels_order_idx\` ON \`posts_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`posts_rels_parent_idx\` ON \`posts_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`posts_rels_path_idx\` ON \`posts_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`posts_rels_admins_id_idx\` ON \`posts_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`posts_rels_users_id_idx\` ON \`posts_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_posts_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_content\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_posts_v_parent_idx\` ON \`_posts_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_version_version_updated_at_idx\` ON \`_posts_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_version_version_created_at_idx\` ON \`_posts_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_created_at_idx\` ON \`_posts_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_updated_at_idx\` ON \`_posts_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_posts_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_posts_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_posts_v_rels_order_idx\` ON \`_posts_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_rels_parent_idx\` ON \`_posts_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_rels_path_idx\` ON \`_posts_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_rels_admins_id_idx\` ON \`_posts_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_posts_v_rels_users_id_idx\` ON \`_posts_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`users_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`users_sessions_order_idx\` ON \`users_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`users_sessions_parent_id_idx\` ON \`users_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`users\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`email\` text NOT NULL,
  	\`reset_password_token\` text,
  	\`reset_password_expiration\` text,
  	\`salt\` text,
  	\`hash\` text,
  	\`reset_password_requested_at\` text,
  	\`login_attempts\` numeric DEFAULT 0,
  	\`lock_until\` text
  );
  `)
  await db.run(sql`CREATE INDEX \`users_updated_at_idx\` ON \`users\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`users_created_at_idx\` ON \`users\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`users_email_idx\` ON \`users\` (\`email\`);`)
  await db.run(sql`CREATE TABLE \`users_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`users_rels_order_idx\` ON \`users_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`users_rels_parent_idx\` ON \`users_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`users_rels_path_idx\` ON \`users_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`users_rels_admins_id_idx\` ON \`users_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`users_rels_users_id_idx\` ON \`users_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_users_v_version_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`_uuid\` text NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_users_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_users_v_version_sessions_order_idx\` ON \`_users_v_version_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_version_sessions_parent_id_idx\` ON \`_users_v_version_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_users_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_email\` text NOT NULL,
  	\`version_reset_password_token\` text,
  	\`version_reset_password_expiration\` text,
  	\`version_salt\` text,
  	\`version_hash\` text,
  	\`version_reset_password_requested_at\` text,
  	\`version_login_attempts\` numeric DEFAULT 0,
  	\`version_lock_until\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_users_v_parent_idx\` ON \`_users_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_version_version_updated_at_idx\` ON \`_users_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_version_version_created_at_idx\` ON \`_users_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_version_version_email_idx\` ON \`_users_v\` (\`version_email\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_created_at_idx\` ON \`_users_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_updated_at_idx\` ON \`_users_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_users_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_users_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_users_v_rels_order_idx\` ON \`_users_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_rels_parent_idx\` ON \`_users_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_rels_path_idx\` ON \`_users_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_rels_admins_id_idx\` ON \`_users_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_users_v_rels_users_id_idx\` ON \`_users_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`prof_work\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`fields_current_position_value\` text,
  	\`fields_current_position_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_company_value\` text,
  	\`fields_company_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_previous_experience_value\` text,
  	\`fields_previous_experience_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_skills_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_achievements_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_projects_audience\` text DEFAULT 'everyone' NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_work_order_idx\` ON \`prof_work\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`prof_work_parent_id_idx\` ON \`prof_work\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`prof_education\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`fields_institution_value\` text,
  	\`fields_institution_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_degree_value\` text,
  	\`fields_degree_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_field_of_study_value\` text,
  	\`fields_field_of_study_audience\` text DEFAULT 'everyone' NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_education_order_idx\` ON \`prof_education\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`prof_education_parent_id_idx\` ON \`prof_education\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`prof_other_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`fields_label_value\` text,
  	\`fields_label_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_url_value\` text,
  	\`fields_url_audience\` text DEFAULT 'everyone' NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_other_links_order_idx\` ON \`prof_other_links\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`prof_other_links_parent_id_idx\` ON \`prof_other_links\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`prof\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`owner_id\` text(36) NOT NULL,
  	\`legacy_id\` text NOT NULL,
  	\`identity_key\` text,
  	\`kind\` text DEFAULT 'Personal' NOT NULL,
  	\`display_name\` text NOT NULL,
  	\`username\` text NOT NULL,
  	\`category\` text,
  	\`details_bio_value\` text,
  	\`details_bio_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_personal_motto_value\` text,
  	\`details_personal_motto_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_current_focus_value\` text,
  	\`details_current_focus_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_currently_learning_value\` text,
  	\`details_currently_learning_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_languages_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_full_name_value\` text,
  	\`details_full_name_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_nickname_value\` text,
  	\`details_nickname_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_date_of_birth_value\` text,
  	\`details_date_of_birth_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_gender_value\` text,
  	\`details_gender_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_pronouns_value\` text,
  	\`details_pronouns_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_religion_value\` text,
  	\`details_religion_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_nationality_value\` text,
  	\`details_nationality_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_occupation_value\` text,
  	\`details_occupation_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_country_value\` text,
  	\`details_country_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_current_city_value\` text,
  	\`details_current_city_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_hometown_value\` text,
  	\`details_hometown_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_places_lived_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_time_zone_value\` text,
  	\`details_time_zone_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_website_value\` text,
  	\`details_website_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_portfolio_value\` text,
  	\`details_portfolio_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_public_contact_email_value\` text,
  	\`details_public_contact_email_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_phone_value\` text,
  	\`details_phone_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`details_linkedin_value\` text,
  	\`details_linkedin_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_instagram_value\` text,
  	\`details_instagram_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_facebook_value\` text,
  	\`details_facebook_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_youtube_value\` text,
  	\`details_youtube_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_github_value\` text,
  	\`details_github_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_interests_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_hobbies_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_favorite_books_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_movies_tv_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_music_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_games_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_quotes_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`details_causes_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`photo_value_id\` text(36),
  	\`photo_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`cover_value_id\` text(36),
  	\`cover_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`photo_source_id\` text(36),
  	\`cover_source_id\` text(36),
  	\`photo_crop_x\` numeric DEFAULT 50,
  	\`photo_crop_y\` numeric DEFAULT 50,
  	\`photo_crop_zoom\` numeric DEFAULT 1,
  	\`photo_crop_rotation\` numeric DEFAULT 0,
  	\`cover_crop_x\` numeric DEFAULT 50,
  	\`cover_crop_y\` numeric DEFAULT 50,
  	\`cover_crop_zoom\` numeric DEFAULT 1,
  	\`cover_crop_rotation\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`photo_value_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_value_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`photo_source_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_source_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_owner_idx\` ON \`prof\` (\`owner_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_legacy_id_idx\` ON \`prof\` (\`legacy_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`prof_identity_key_idx\` ON \`prof\` (\`identity_key\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`prof_username_idx\` ON \`prof\` (\`username\`);`)
  await db.run(sql`CREATE INDEX \`prof_photo_photo_value_idx\` ON \`prof\` (\`photo_value_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_cover_cover_value_idx\` ON \`prof\` (\`cover_value_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_photo_source_idx\` ON \`prof\` (\`photo_source_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_cover_source_idx\` ON \`prof\` (\`cover_source_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_updated_at_idx\` ON \`prof\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`prof_created_at_idx\` ON \`prof\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`prof_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_texts_order_parent\` ON \`prof_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`prof_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`prof_id\` text(36),
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`prof_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`prof_rels_order_idx\` ON \`prof_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`prof_rels_parent_idx\` ON \`prof_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_rels_path_idx\` ON \`prof_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`prof_rels_prof_id_idx\` ON \`prof_rels\` (\`prof_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_rels_admins_id_idx\` ON \`prof_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`prof_rels_users_id_idx\` ON \`prof_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v_version_work\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`fields_current_position_value\` text,
  	\`fields_current_position_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_company_value\` text,
  	\`fields_company_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_previous_experience_value\` text,
  	\`fields_previous_experience_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_skills_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_achievements_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_projects_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_prof_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_version_work_order_idx\` ON \`_prof_v_version_work\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_work_parent_id_idx\` ON \`_prof_v_version_work\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v_version_education\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`fields_institution_value\` text,
  	\`fields_institution_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_degree_value\` text,
  	\`fields_degree_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_field_of_study_value\` text,
  	\`fields_field_of_study_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_prof_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_version_education_order_idx\` ON \`_prof_v_version_education\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_education_parent_id_idx\` ON \`_prof_v_version_education\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v_version_other_links\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`fields_label_value\` text,
  	\`fields_label_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`fields_url_value\` text,
  	\`fields_url_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_prof_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_version_other_links_order_idx\` ON \`_prof_v_version_other_links\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_other_links_parent_id_idx\` ON \`_prof_v_version_other_links\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_owner_id\` text(36) NOT NULL,
  	\`version_legacy_id\` text NOT NULL,
  	\`version_identity_key\` text,
  	\`version_kind\` text DEFAULT 'Personal' NOT NULL,
  	\`version_display_name\` text NOT NULL,
  	\`version_username\` text NOT NULL,
  	\`version_category\` text,
  	\`version_details_bio_value\` text,
  	\`version_details_bio_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_personal_motto_value\` text,
  	\`version_details_personal_motto_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_current_focus_value\` text,
  	\`version_details_current_focus_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_currently_learning_value\` text,
  	\`version_details_currently_learning_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_languages_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_full_name_value\` text,
  	\`version_details_full_name_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_nickname_value\` text,
  	\`version_details_nickname_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_date_of_birth_value\` text,
  	\`version_details_date_of_birth_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_gender_value\` text,
  	\`version_details_gender_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_pronouns_value\` text,
  	\`version_details_pronouns_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_religion_value\` text,
  	\`version_details_religion_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_nationality_value\` text,
  	\`version_details_nationality_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_occupation_value\` text,
  	\`version_details_occupation_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_country_value\` text,
  	\`version_details_country_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_current_city_value\` text,
  	\`version_details_current_city_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_hometown_value\` text,
  	\`version_details_hometown_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_places_lived_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_time_zone_value\` text,
  	\`version_details_time_zone_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_website_value\` text,
  	\`version_details_website_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_portfolio_value\` text,
  	\`version_details_portfolio_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_public_contact_email_value\` text,
  	\`version_details_public_contact_email_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_phone_value\` text,
  	\`version_details_phone_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_details_linkedin_value\` text,
  	\`version_details_linkedin_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_instagram_value\` text,
  	\`version_details_instagram_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_facebook_value\` text,
  	\`version_details_facebook_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_youtube_value\` text,
  	\`version_details_youtube_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_github_value\` text,
  	\`version_details_github_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_interests_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_hobbies_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_favorite_books_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_movies_tv_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_music_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_games_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_quotes_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_details_causes_audience\` text DEFAULT 'everyone' NOT NULL,
  	\`version_photo_value_id\` text(36),
  	\`version_photo_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_cover_value_id\` text(36),
  	\`version_cover_audience\` text DEFAULT 'only-me' NOT NULL,
  	\`version_photo_source_id\` text(36),
  	\`version_cover_source_id\` text(36),
  	\`version_photo_crop_x\` numeric DEFAULT 50,
  	\`version_photo_crop_y\` numeric DEFAULT 50,
  	\`version_photo_crop_zoom\` numeric DEFAULT 1,
  	\`version_photo_crop_rotation\` numeric DEFAULT 0,
  	\`version_cover_crop_x\` numeric DEFAULT 50,
  	\`version_cover_crop_y\` numeric DEFAULT 50,
  	\`version_cover_crop_zoom\` numeric DEFAULT 1,
  	\`version_cover_crop_rotation\` numeric DEFAULT 0,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_value_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_value_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_source_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_source_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_parent_idx\` ON \`_prof_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_owner_idx\` ON \`_prof_v\` (\`version_owner_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_legacy_id_idx\` ON \`_prof_v\` (\`version_legacy_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_identity_key_idx\` ON \`_prof_v\` (\`version_identity_key\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_username_idx\` ON \`_prof_v\` (\`version_username\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_photo_version_photo_value_idx\` ON \`_prof_v\` (\`version_photo_value_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_cover_version_cover_value_idx\` ON \`_prof_v\` (\`version_cover_value_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_photo_source_idx\` ON \`_prof_v\` (\`version_photo_source_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_cover_source_idx\` ON \`_prof_v\` (\`version_cover_source_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_updated_at_idx\` ON \`_prof_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_version_version_created_at_idx\` ON \`_prof_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_created_at_idx\` ON \`_prof_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_updated_at_idx\` ON \`_prof_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v_texts\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`text\` text,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_prof_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_texts_order_parent\` ON \`_prof_v_texts\` (\`order\`,\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_prof_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`prof_id\` text(36),
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_prof_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`prof_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_order_idx\` ON \`_prof_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_parent_idx\` ON \`_prof_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_path_idx\` ON \`_prof_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_prof_id_idx\` ON \`_prof_v_rels\` (\`prof_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_admins_id_idx\` ON \`_prof_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_prof_v_rels_users_id_idx\` ON \`_prof_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`profile_relationships\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`actor_id\` text(36) NOT NULL,
  	\`target_id\` text(36) NOT NULL,
  	\`kind\` text NOT NULL,
  	\`accepted\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`actor_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`target_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`profile_relationships_actor_idx\` ON \`profile_relationships\` (\`actor_id\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_target_idx\` ON \`profile_relationships\` (\`target_id\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_updated_at_idx\` ON \`profile_relationships\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_created_at_idx\` ON \`profile_relationships\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`profile_relationships_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`profile_relationships\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`profile_relationships_rels_order_idx\` ON \`profile_relationships_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_rels_parent_idx\` ON \`profile_relationships_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_rels_path_idx\` ON \`profile_relationships_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_rels_admins_id_idx\` ON \`profile_relationships_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`profile_relationships_rels_users_id_idx\` ON \`profile_relationships_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_profile_relationships_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_actor_id\` text(36) NOT NULL,
  	\`version_target_id\` text(36) NOT NULL,
  	\`version_kind\` text NOT NULL,
  	\`version_accepted\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`profile_relationships\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_actor_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_target_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_parent_idx\` ON \`_profile_relationships_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_version_version_actor_idx\` ON \`_profile_relationships_v\` (\`version_actor_id\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_version_version_target_idx\` ON \`_profile_relationships_v\` (\`version_target_id\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_version_version_updated_at_idx\` ON \`_profile_relationships_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_version_version_created_at_idx\` ON \`_profile_relationships_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_created_at_idx\` ON \`_profile_relationships_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_updated_at_idx\` ON \`_profile_relationships_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_profile_relationships_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_profile_relationships_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_rels_order_idx\` ON \`_profile_relationships_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_rels_parent_idx\` ON \`_profile_relationships_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_rels_path_idx\` ON \`_profile_relationships_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_rels_admins_id_idx\` ON \`_profile_relationships_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_profile_relationships_v_rels_users_id_idx\` ON \`_profile_relationships_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`pages\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`owner_id\` text(36),
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`category\` text NOT NULL,
  	\`bio\` text NOT NULL,
  	\`photo_id\` text(36),
  	\`cover_id\` text(36),
  	\`website\` text,
  	\`contact_email\` text,
  	\`phone\` text,
  	\`location\` text,
  	\`visibility\` text DEFAULT 'public' NOT NULL,
  	\`messaging\` integer DEFAULT true,
  	\`followers_visible\` integer DEFAULT true,
  	\`notifications\` integer DEFAULT true,
  	\`moderation_words\` text,
  	\`demo_followers\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`pages_owner_idx\` ON \`pages\` (\`owner_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`pages_slug_idx\` ON \`pages\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`pages_photo_idx\` ON \`pages\` (\`photo_id\`);`)
  await db.run(sql`CREATE INDEX \`pages_cover_idx\` ON \`pages\` (\`cover_id\`);`)
  await db.run(sql`CREATE INDEX \`pages_updated_at_idx\` ON \`pages\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`pages_created_at_idx\` ON \`pages\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`pages_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`pages_rels_order_idx\` ON \`pages_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`pages_rels_parent_idx\` ON \`pages_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`pages_rels_path_idx\` ON \`pages_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`pages_rels_admins_id_idx\` ON \`pages_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`pages_rels_users_id_idx\` ON \`pages_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_pages_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_owner_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_category\` text NOT NULL,
  	\`version_bio\` text NOT NULL,
  	\`version_photo_id\` text(36),
  	\`version_cover_id\` text(36),
  	\`version_website\` text,
  	\`version_contact_email\` text,
  	\`version_phone\` text,
  	\`version_location\` text,
  	\`version_visibility\` text DEFAULT 'public' NOT NULL,
  	\`version_messaging\` integer DEFAULT true,
  	\`version_followers_visible\` integer DEFAULT true,
  	\`version_notifications\` integer DEFAULT true,
  	\`version_moderation_words\` text,
  	\`version_demo_followers\` numeric DEFAULT 0,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_pages_v_parent_idx\` ON \`_pages_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_owner_idx\` ON \`_pages_v\` (\`version_owner_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_slug_idx\` ON \`_pages_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_photo_idx\` ON \`_pages_v\` (\`version_photo_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_cover_idx\` ON \`_pages_v\` (\`version_cover_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_updated_at_idx\` ON \`_pages_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_version_version_created_at_idx\` ON \`_pages_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_created_at_idx\` ON \`_pages_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_updated_at_idx\` ON \`_pages_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_pages_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_pages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_pages_v_rels_order_idx\` ON \`_pages_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_rels_parent_idx\` ON \`_pages_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_rels_path_idx\` ON \`_pages_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_rels_admins_id_idx\` ON \`_pages_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_pages_v_rels_users_id_idx\` ON \`_pages_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`page_posts\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`page_id\` text(36) NOT NULL,
  	\`text\` text NOT NULL,
  	\`image_id\` text(36),
  	\`status\` text DEFAULT 'published' NOT NULL,
  	\`pinned\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`page_posts_page_idx\` ON \`page_posts\` (\`page_id\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_image_idx\` ON \`page_posts\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_updated_at_idx\` ON \`page_posts\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_created_at_idx\` ON \`page_posts\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`page_posts_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`page_posts_rels_order_idx\` ON \`page_posts_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_rels_parent_idx\` ON \`page_posts_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_rels_path_idx\` ON \`page_posts_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_rels_admins_id_idx\` ON \`page_posts_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`page_posts_rels_users_id_idx\` ON \`page_posts_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_page_posts_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_page_id\` text(36) NOT NULL,
  	\`version_text\` text NOT NULL,
  	\`version_image_id\` text(36),
  	\`version_status\` text DEFAULT 'published' NOT NULL,
  	\`version_pinned\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_posts\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_posts_v_parent_idx\` ON \`_page_posts_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_version_version_page_idx\` ON \`_page_posts_v\` (\`version_page_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_version_version_image_idx\` ON \`_page_posts_v\` (\`version_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_version_version_updated_at_idx\` ON \`_page_posts_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_version_version_created_at_idx\` ON \`_page_posts_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_created_at_idx\` ON \`_page_posts_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_updated_at_idx\` ON \`_page_posts_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_page_posts_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_page_posts_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_posts_v_rels_order_idx\` ON \`_page_posts_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_rels_parent_idx\` ON \`_page_posts_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_rels_path_idx\` ON \`_page_posts_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_rels_admins_id_idx\` ON \`_page_posts_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_posts_v_rels_users_id_idx\` ON \`_page_posts_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`page_members\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`page_id\` text(36) NOT NULL,
  	\`email\` text NOT NULL,
  	\`role\` text NOT NULL,
  	\`status\` text DEFAULT 'pending',
  	\`invited_by_id\` text(36),
  	\`identity_key\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`invited_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`page_members_page_idx\` ON \`page_members\` (\`page_id\`);`)
  await db.run(sql`CREATE INDEX \`page_members_invited_by_idx\` ON \`page_members\` (\`invited_by_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`page_members_identity_key_idx\` ON \`page_members\` (\`identity_key\`);`)
  await db.run(sql`CREATE INDEX \`page_members_updated_at_idx\` ON \`page_members\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`page_members_created_at_idx\` ON \`page_members\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`page_members_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_members\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`page_members_rels_order_idx\` ON \`page_members_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`page_members_rels_parent_idx\` ON \`page_members_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`page_members_rels_path_idx\` ON \`page_members_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`page_members_rels_admins_id_idx\` ON \`page_members_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`page_members_rels_users_id_idx\` ON \`page_members_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_page_members_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_page_id\` text(36) NOT NULL,
  	\`version_email\` text NOT NULL,
  	\`version_role\` text NOT NULL,
  	\`version_status\` text DEFAULT 'pending',
  	\`version_invited_by_id\` text(36),
  	\`version_identity_key\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_members\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_invited_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_members_v_parent_idx\` ON \`_page_members_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_version_version_page_idx\` ON \`_page_members_v\` (\`version_page_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_version_version_invited_by_idx\` ON \`_page_members_v\` (\`version_invited_by_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_version_version_identity_key_idx\` ON \`_page_members_v\` (\`version_identity_key\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_version_version_updated_at_idx\` ON \`_page_members_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_version_version_created_at_idx\` ON \`_page_members_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_created_at_idx\` ON \`_page_members_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_updated_at_idx\` ON \`_page_members_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_page_members_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_page_members_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_members_v_rels_order_idx\` ON \`_page_members_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_rels_parent_idx\` ON \`_page_members_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_rels_path_idx\` ON \`_page_members_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_rels_admins_id_idx\` ON \`_page_members_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_members_v_rels_users_id_idx\` ON \`_page_members_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`page_follows\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`page_id\` text(36) NOT NULL,
  	\`user_id\` text(36),
  	\`display_name\` text,
  	\`identity_key\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`page_follows_page_idx\` ON \`page_follows\` (\`page_id\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_user_idx\` ON \`page_follows\` (\`user_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`page_follows_identity_key_idx\` ON \`page_follows\` (\`identity_key\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_updated_at_idx\` ON \`page_follows\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_created_at_idx\` ON \`page_follows\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`page_follows_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_follows\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`page_follows_rels_order_idx\` ON \`page_follows_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_rels_parent_idx\` ON \`page_follows_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_rels_path_idx\` ON \`page_follows_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_rels_admins_id_idx\` ON \`page_follows_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`page_follows_rels_users_id_idx\` ON \`page_follows_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_page_follows_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_page_id\` text(36) NOT NULL,
  	\`version_user_id\` text(36),
  	\`version_display_name\` text,
  	\`version_identity_key\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_follows\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_follows_v_parent_idx\` ON \`_page_follows_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_version_version_page_idx\` ON \`_page_follows_v\` (\`version_page_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_version_version_user_idx\` ON \`_page_follows_v\` (\`version_user_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_version_version_identity_key_idx\` ON \`_page_follows_v\` (\`version_identity_key\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_version_version_updated_at_idx\` ON \`_page_follows_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_version_version_created_at_idx\` ON \`_page_follows_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_created_at_idx\` ON \`_page_follows_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_updated_at_idx\` ON \`_page_follows_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_page_follows_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_page_follows_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_follows_v_rels_order_idx\` ON \`_page_follows_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_rels_parent_idx\` ON \`_page_follows_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_rels_path_idx\` ON \`_page_follows_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_rels_admins_id_idx\` ON \`_page_follows_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_follows_v_rels_users_id_idx\` ON \`_page_follows_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`page_messages\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`page_id\` text(36) NOT NULL,
  	\`sender_id\` text(36),
  	\`sender_name\` text,
  	\`text\` text NOT NULL,
  	\`read\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`sender_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`page_messages_page_idx\` ON \`page_messages\` (\`page_id\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_sender_idx\` ON \`page_messages\` (\`sender_id\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_updated_at_idx\` ON \`page_messages\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_created_at_idx\` ON \`page_messages\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`page_messages_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_messages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`page_messages_rels_order_idx\` ON \`page_messages_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_rels_parent_idx\` ON \`page_messages_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_rels_path_idx\` ON \`page_messages_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_rels_admins_id_idx\` ON \`page_messages_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`page_messages_rels_users_id_idx\` ON \`page_messages_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_page_messages_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_page_id\` text(36) NOT NULL,
  	\`version_sender_id\` text(36),
  	\`version_sender_name\` text,
  	\`version_text\` text NOT NULL,
  	\`version_read\` integer DEFAULT false,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`page_messages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_page_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_sender_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_messages_v_parent_idx\` ON \`_page_messages_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_version_version_page_idx\` ON \`_page_messages_v\` (\`version_page_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_version_version_sender_idx\` ON \`_page_messages_v\` (\`version_sender_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_version_version_updated_at_idx\` ON \`_page_messages_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_version_version_created_at_idx\` ON \`_page_messages_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_created_at_idx\` ON \`_page_messages_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_updated_at_idx\` ON \`_page_messages_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_page_messages_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_page_messages_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_page_messages_v_rels_order_idx\` ON \`_page_messages_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_rels_parent_idx\` ON \`_page_messages_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_rels_path_idx\` ON \`_page_messages_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_rels_admins_id_idx\` ON \`_page_messages_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_page_messages_v_rels_users_id_idx\` ON \`_page_messages_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`communities\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`owner_id\` text(36),
  	\`owner_name\` text,
  	\`member_count\` numeric DEFAULT 1,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`description\` text NOT NULL,
  	\`category\` text NOT NULL,
  	\`photo_id\` text(36),
  	\`cover_id\` text(36),
  	\`privacy\` text DEFAULT 'public' NOT NULL,
  	\`member_approval\` integer DEFAULT false,
  	\`joining\` text DEFAULT 'Anyone' NOT NULL,
  	\`guidelines\` text NOT NULL,
  	\`posting\` text DEFAULT 'Members' NOT NULL,
  	\`post_approval\` integer DEFAULT false,
  	\`moderation_words\` text,
  	\`links\` text DEFAULT 'Allowed' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`communities_owner_idx\` ON \`communities\` (\`owner_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`communities_slug_idx\` ON \`communities\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`communities_photo_idx\` ON \`communities\` (\`photo_id\`);`)
  await db.run(sql`CREATE INDEX \`communities_cover_idx\` ON \`communities\` (\`cover_id\`);`)
  await db.run(sql`CREATE INDEX \`communities_updated_at_idx\` ON \`communities\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`communities_created_at_idx\` ON \`communities\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`communities_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`communities_rels_order_idx\` ON \`communities_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`communities_rels_parent_idx\` ON \`communities_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`communities_rels_path_idx\` ON \`communities_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`communities_rels_admins_id_idx\` ON \`communities_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`communities_rels_users_id_idx\` ON \`communities_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_communities_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_owner_id\` text(36),
  	\`version_owner_name\` text,
  	\`version_member_count\` numeric DEFAULT 1,
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_description\` text NOT NULL,
  	\`version_category\` text NOT NULL,
  	\`version_photo_id\` text(36),
  	\`version_cover_id\` text(36),
  	\`version_privacy\` text DEFAULT 'public' NOT NULL,
  	\`version_member_approval\` integer DEFAULT false,
  	\`version_joining\` text DEFAULT 'Anyone' NOT NULL,
  	\`version_guidelines\` text NOT NULL,
  	\`version_posting\` text DEFAULT 'Members' NOT NULL,
  	\`version_post_approval\` integer DEFAULT false,
  	\`version_moderation_words\` text,
  	\`version_links\` text DEFAULT 'Allowed' NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_owner_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_photo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_cover_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_communities_v_parent_idx\` ON \`_communities_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_owner_idx\` ON \`_communities_v\` (\`version_owner_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_slug_idx\` ON \`_communities_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_photo_idx\` ON \`_communities_v\` (\`version_photo_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_cover_idx\` ON \`_communities_v\` (\`version_cover_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_updated_at_idx\` ON \`_communities_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_version_version_created_at_idx\` ON \`_communities_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_created_at_idx\` ON \`_communities_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_updated_at_idx\` ON \`_communities_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_communities_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_communities_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_communities_v_rels_order_idx\` ON \`_communities_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_rels_parent_idx\` ON \`_communities_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_rels_path_idx\` ON \`_communities_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_rels_admins_id_idx\` ON \`_communities_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_communities_v_rels_users_id_idx\` ON \`_communities_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`community_members\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`community_id\` text(36) NOT NULL,
  	\`user_id\` text(36) NOT NULL,
  	\`display_name\` text,
  	\`role\` text DEFAULT 'member' NOT NULL,
  	\`status\` text DEFAULT 'pending' NOT NULL,
  	\`identity_key\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`community_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`community_members_community_idx\` ON \`community_members\` (\`community_id\`);`)
  await db.run(sql`CREATE INDEX \`community_members_user_idx\` ON \`community_members\` (\`user_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`community_members_identity_key_idx\` ON \`community_members\` (\`identity_key\`);`)
  await db.run(sql`CREATE INDEX \`community_members_updated_at_idx\` ON \`community_members\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`community_members_created_at_idx\` ON \`community_members\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`community_members_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`community_members\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`community_members_rels_order_idx\` ON \`community_members_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`community_members_rels_parent_idx\` ON \`community_members_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`community_members_rels_path_idx\` ON \`community_members_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`community_members_rels_admins_id_idx\` ON \`community_members_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`community_members_rels_users_id_idx\` ON \`community_members_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_community_members_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_community_id\` text(36) NOT NULL,
  	\`version_user_id\` text(36) NOT NULL,
  	\`version_display_name\` text,
  	\`version_role\` text DEFAULT 'member' NOT NULL,
  	\`version_status\` text DEFAULT 'pending' NOT NULL,
  	\`version_identity_key\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`community_members\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_community_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_community_members_v_parent_idx\` ON \`_community_members_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_version_version_community_idx\` ON \`_community_members_v\` (\`version_community_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_version_version_user_idx\` ON \`_community_members_v\` (\`version_user_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_version_version_identity_key_idx\` ON \`_community_members_v\` (\`version_identity_key\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_version_version_updated_at_idx\` ON \`_community_members_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_version_version_created_at_idx\` ON \`_community_members_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_created_at_idx\` ON \`_community_members_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_updated_at_idx\` ON \`_community_members_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_community_members_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_community_members_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_community_members_v_rels_order_idx\` ON \`_community_members_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_rels_parent_idx\` ON \`_community_members_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_rels_path_idx\` ON \`_community_members_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_rels_admins_id_idx\` ON \`_community_members_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_members_v_rels_users_id_idx\` ON \`_community_members_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`community_posts\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`community_id\` text(36) NOT NULL,
  	\`author_id\` text(36),
  	\`author_name\` text,
  	\`text\` text NOT NULL,
  	\`status\` text DEFAULT 'pending' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`community_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`author_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`community_posts_community_idx\` ON \`community_posts\` (\`community_id\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_author_idx\` ON \`community_posts\` (\`author_id\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_updated_at_idx\` ON \`community_posts\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_created_at_idx\` ON \`community_posts\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`community_posts_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`community_posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`community_posts_rels_order_idx\` ON \`community_posts_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_rels_parent_idx\` ON \`community_posts_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_rels_path_idx\` ON \`community_posts_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_rels_admins_id_idx\` ON \`community_posts_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`community_posts_rels_users_id_idx\` ON \`community_posts_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_community_posts_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_community_id\` text(36) NOT NULL,
  	\`version_author_id\` text(36),
  	\`version_author_name\` text,
  	\`version_text\` text NOT NULL,
  	\`version_status\` text DEFAULT 'pending' NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`community_posts\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_community_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_author_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_community_posts_v_parent_idx\` ON \`_community_posts_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_version_version_community_idx\` ON \`_community_posts_v\` (\`version_community_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_version_version_author_idx\` ON \`_community_posts_v\` (\`version_author_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_version_version_updated_at_idx\` ON \`_community_posts_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_version_version_created_at_idx\` ON \`_community_posts_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_created_at_idx\` ON \`_community_posts_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_updated_at_idx\` ON \`_community_posts_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_community_posts_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_community_posts_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_community_posts_v_rels_order_idx\` ON \`_community_posts_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_rels_parent_idx\` ON \`_community_posts_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_rels_path_idx\` ON \`_community_posts_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_rels_admins_id_idx\` ON \`_community_posts_v_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`_community_posts_v_rels_users_id_idx\` ON \`_community_posts_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`payload_kv\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	\`data\` text NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`payload_kv_key_idx\` ON \`payload_kv\` (\`key\`);`)
  await db.run(sql`CREATE TABLE \`payload_locked_documents\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`global_slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_global_slug_idx\` ON \`payload_locked_documents\` (\`global_slug\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_updated_at_idx\` ON \`payload_locked_documents\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_created_at_idx\` ON \`payload_locked_documents\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`media_id\` text(36),
  	\`folders_id\` text(36),
  	\`tags_id\` text(36),
  	\`posts_id\` text(36),
  	\`users_id\` text(36),
  	\`prof_id\` text(36),
  	\`profile_relationships_id\` text(36),
  	\`pages_id\` text(36),
  	\`page_posts_id\` text(36),
  	\`page_members_id\` text(36),
  	\`page_follows_id\` text(36),
  	\`page_messages_id\` text(36),
  	\`communities_id\` text(36),
  	\`community_members_id\` text(36),
  	\`community_posts_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`folders_id\`) REFERENCES \`folders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`posts_id\`) REFERENCES \`posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`prof_id\`) REFERENCES \`prof\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`profile_relationships_id\`) REFERENCES \`profile_relationships\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`page_posts_id\`) REFERENCES \`page_posts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`page_members_id\`) REFERENCES \`page_members\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`page_follows_id\`) REFERENCES \`page_follows\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`page_messages_id\`) REFERENCES \`page_messages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`communities_id\`) REFERENCES \`communities\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`community_members_id\`) REFERENCES \`community_members\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`community_posts_id\`) REFERENCES \`community_posts\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_admins_id_idx\` ON \`payload_locked_documents_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_folders_id_idx\` ON \`payload_locked_documents_rels\` (\`folders_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_tags_id_idx\` ON \`payload_locked_documents_rels\` (\`tags_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`posts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_prof_id_idx\` ON \`payload_locked_documents_rels\` (\`prof_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_profile_relationships_id_idx\` ON \`payload_locked_documents_rels\` (\`profile_relationships_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_page_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`page_posts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_page_members_id_idx\` ON \`payload_locked_documents_rels\` (\`page_members_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_page_follows_id_idx\` ON \`payload_locked_documents_rels\` (\`page_follows_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_page_messages_id_idx\` ON \`payload_locked_documents_rels\` (\`page_messages_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_communities_id_idx\` ON \`payload_locked_documents_rels\` (\`communities_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_community_members_id_idx\` ON \`payload_locked_documents_rels\` (\`community_members_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_community_posts_id_idx\` ON \`payload_locked_documents_rels\` (\`community_posts_id\`);`)
  await db.run(sql`CREATE TABLE \`payload_preferences\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`key\` text,
  	\`value\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_preferences_key_idx\` ON \`payload_preferences\` (\`key\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_updated_at_idx\` ON \`payload_preferences\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_created_at_idx\` ON \`payload_preferences\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`payload_preferences_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_preferences\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_order_idx\` ON \`payload_preferences_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_parent_idx\` ON \`payload_preferences_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_path_idx\` ON \`payload_preferences_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_admins_id_idx\` ON \`payload_preferences_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_users_id_idx\` ON \`payload_preferences_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`payload_migrations\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`batch\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_migrations_updated_at_idx\` ON \`payload_migrations\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payload_migrations_created_at_idx\` ON \`payload_migrations\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`payload_llm_instructions\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`entity_slug\` text NOT NULL,
  	\`entity_type\` text NOT NULL,
  	\`additional_instructions\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_entity_slug_idx\` ON \`payload_llm_instructions\` (\`entity_slug\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_updated_at_idx\` ON \`payload_llm_instructions\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_created_at_idx\` ON \`payload_llm_instructions\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`payload_llm_instructions_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text NOT NULL,
  	\`path\` text NOT NULL,
  	\`admins_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_llm_instructions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`admins_id\`) REFERENCES \`admins\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_rels_order_idx\` ON \`payload_llm_instructions_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_rels_parent_idx\` ON \`payload_llm_instructions_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_rels_path_idx\` ON \`payload_llm_instructions_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_rels_admins_id_idx\` ON \`payload_llm_instructions_rels\` (\`admins_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_llm_instructions_rels_users_id_idx\` ON \`payload_llm_instructions_rels\` (\`users_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`admins_sessions\`;`)
  await db.run(sql`DROP TABLE \`admins\`;`)
  await db.run(sql`DROP TABLE \`admins_rels\`;`)
  await db.run(sql`DROP TABLE \`_admins_v_version_sessions\`;`)
  await db.run(sql`DROP TABLE \`_admins_v\`;`)
  await db.run(sql`DROP TABLE \`_admins_v_rels\`;`)
  await db.run(sql`DROP TABLE \`media\`;`)
  await db.run(sql`DROP TABLE \`media_rels\`;`)
  await db.run(sql`DROP TABLE \`_media_v\`;`)
  await db.run(sql`DROP TABLE \`_media_v_rels\`;`)
  await db.run(sql`DROP TABLE \`folders\`;`)
  await db.run(sql`DROP TABLE \`folders_rels\`;`)
  await db.run(sql`DROP TABLE \`_folders_v\`;`)
  await db.run(sql`DROP TABLE \`_folders_v_rels\`;`)
  await db.run(sql`DROP TABLE \`tags\`;`)
  await db.run(sql`DROP TABLE \`tags_rels\`;`)
  await db.run(sql`DROP TABLE \`_tags_v\`;`)
  await db.run(sql`DROP TABLE \`_tags_v_rels\`;`)
  await db.run(sql`DROP TABLE \`posts\`;`)
  await db.run(sql`DROP TABLE \`posts_rels\`;`)
  await db.run(sql`DROP TABLE \`_posts_v\`;`)
  await db.run(sql`DROP TABLE \`_posts_v_rels\`;`)
  await db.run(sql`DROP TABLE \`users_sessions\`;`)
  await db.run(sql`DROP TABLE \`users\`;`)
  await db.run(sql`DROP TABLE \`users_rels\`;`)
  await db.run(sql`DROP TABLE \`_users_v_version_sessions\`;`)
  await db.run(sql`DROP TABLE \`_users_v\`;`)
  await db.run(sql`DROP TABLE \`_users_v_rels\`;`)
  await db.run(sql`DROP TABLE \`prof_work\`;`)
  await db.run(sql`DROP TABLE \`prof_education\`;`)
  await db.run(sql`DROP TABLE \`prof_other_links\`;`)
  await db.run(sql`DROP TABLE \`prof\`;`)
  await db.run(sql`DROP TABLE \`prof_texts\`;`)
  await db.run(sql`DROP TABLE \`prof_rels\`;`)
  await db.run(sql`DROP TABLE \`_prof_v_version_work\`;`)
  await db.run(sql`DROP TABLE \`_prof_v_version_education\`;`)
  await db.run(sql`DROP TABLE \`_prof_v_version_other_links\`;`)
  await db.run(sql`DROP TABLE \`_prof_v\`;`)
  await db.run(sql`DROP TABLE \`_prof_v_texts\`;`)
  await db.run(sql`DROP TABLE \`_prof_v_rels\`;`)
  await db.run(sql`DROP TABLE \`profile_relationships\`;`)
  await db.run(sql`DROP TABLE \`profile_relationships_rels\`;`)
  await db.run(sql`DROP TABLE \`_profile_relationships_v\`;`)
  await db.run(sql`DROP TABLE \`_profile_relationships_v_rels\`;`)
  await db.run(sql`DROP TABLE \`pages\`;`)
  await db.run(sql`DROP TABLE \`pages_rels\`;`)
  await db.run(sql`DROP TABLE \`_pages_v\`;`)
  await db.run(sql`DROP TABLE \`_pages_v_rels\`;`)
  await db.run(sql`DROP TABLE \`page_posts\`;`)
  await db.run(sql`DROP TABLE \`page_posts_rels\`;`)
  await db.run(sql`DROP TABLE \`_page_posts_v\`;`)
  await db.run(sql`DROP TABLE \`_page_posts_v_rels\`;`)
  await db.run(sql`DROP TABLE \`page_members\`;`)
  await db.run(sql`DROP TABLE \`page_members_rels\`;`)
  await db.run(sql`DROP TABLE \`_page_members_v\`;`)
  await db.run(sql`DROP TABLE \`_page_members_v_rels\`;`)
  await db.run(sql`DROP TABLE \`page_follows\`;`)
  await db.run(sql`DROP TABLE \`page_follows_rels\`;`)
  await db.run(sql`DROP TABLE \`_page_follows_v\`;`)
  await db.run(sql`DROP TABLE \`_page_follows_v_rels\`;`)
  await db.run(sql`DROP TABLE \`page_messages\`;`)
  await db.run(sql`DROP TABLE \`page_messages_rels\`;`)
  await db.run(sql`DROP TABLE \`_page_messages_v\`;`)
  await db.run(sql`DROP TABLE \`_page_messages_v_rels\`;`)
  await db.run(sql`DROP TABLE \`communities\`;`)
  await db.run(sql`DROP TABLE \`communities_rels\`;`)
  await db.run(sql`DROP TABLE \`_communities_v\`;`)
  await db.run(sql`DROP TABLE \`_communities_v_rels\`;`)
  await db.run(sql`DROP TABLE \`community_members\`;`)
  await db.run(sql`DROP TABLE \`community_members_rels\`;`)
  await db.run(sql`DROP TABLE \`_community_members_v\`;`)
  await db.run(sql`DROP TABLE \`_community_members_v_rels\`;`)
  await db.run(sql`DROP TABLE \`community_posts\`;`)
  await db.run(sql`DROP TABLE \`community_posts_rels\`;`)
  await db.run(sql`DROP TABLE \`_community_posts_v\`;`)
  await db.run(sql`DROP TABLE \`_community_posts_v_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_kv\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_preferences\`;`)
  await db.run(sql`DROP TABLE \`payload_preferences_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_migrations\`;`)
  await db.run(sql`DROP TABLE \`payload_llm_instructions\`;`)
  await db.run(sql`DROP TABLE \`payload_llm_instructions_rels\`;`)
}
