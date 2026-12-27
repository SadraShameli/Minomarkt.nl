import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226201231 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "saved_dish" drop constraint if exists "saved_dish_customer_id_dish_id_unique";`);
    this.addSql(`alter table if exists "one_time_link" drop constraint if exists "one_time_link_code_hash_unique";`);
    this.addSql(`alter table if exists "newsletter_signup" drop constraint if exists "newsletter_signup_old_id_unique";`);
    this.addSql(`alter table if exists "customer_profile" drop constraint if exists "customer_profile_customer_id_unique";`);
    this.addSql(`create table if not exists "blocked_address" ("id" text not null, "email_key" text not null, "reason" text check ("reason" in ('does_not_exist', 'complaint')) not null, "time" timestamptz not null, "released_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "blocked_address_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_blocked_address_deleted_at" ON "blocked_address" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_blocked_address_email_key" ON "blocked_address" ("email_key") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "customer_profile" ("id" text not null, "customer_id" text not null, "display_name" text null, "confirmed_email" text null, "sessions_valid_after" timestamptz null, "last_sign_in_at" timestamptz null, "allergens" text[] null, "allergens_consent_at" timestamptz null, "allergens_consent_text" text null, "preferred_pickup_time" text null, "message_choices" jsonb null, "newsletter_consent" boolean not null default false, "newsletter_consent_text" text null, "newsletter_consent_at" timestamptz null, "refused_measuring" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "customer_profile_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_customer_profile_customer_id_unique" ON "customer_profile" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_profile_deleted_at" ON "customer_profile" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_profile_confirmed_email" ON "customer_profile" ("confirmed_email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_profile_updated_at" ON "customer_profile" ("updated_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "message_refusal" ("id" text not null, "email_key" text null, "phone_key" text null, "kind" text check ("kind" in ('review', 'newsletter', 'reminder')) not null, "stop_key" text null, "time" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "message_refusal_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_refusal_deleted_at" ON "message_refusal" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_refusal_email_key_kind" ON "message_refusal" ("email_key", "kind") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_refusal_phone_key_kind" ON "message_refusal" ("phone_key", "kind") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "newsletter_signup" ("id" text not null, "request_id" text null, "contact" text null, "email_key" text not null, "list" text null, "state" text check ("state" in ('pending', 'processing', 'confirming', 'accepted', 'failed', 'cancelled')) not null default 'pending', "attempts" integer not null default 0, "next_attempt_at" timestamptz null, "last_answer" text null, "consent_text" text null, "consent_at" timestamptz null, "old_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "newsletter_signup_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_signup_deleted_at" ON "newsletter_signup" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_signup_request_id" ON "newsletter_signup" ("request_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_signup_email_key" ON "newsletter_signup" ("email_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_newsletter_signup_state_next_attempt_at" ON "newsletter_signup" ("state", "next_attempt_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_newsletter_signup_old_id_unique" ON "newsletter_signup" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "one_time_link" ("id" text not null, "kind" text check ("kind" in ('sign_in', 'email_change', 'email_undo', 'set_password', 'claim_orders', 'newsletter', 'privacy', 'stock_alert', 'shop_mailbox')) not null, "code_hash" text not null, "subject" text null, "target" text null, "expires_at" timestamptz null, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "one_time_link_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_one_time_link_code_hash_unique" ON "one_time_link" ("code_hash") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_one_time_link_deleted_at" ON "one_time_link" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_one_time_link_kind_subject" ON "one_time_link" ("kind", "subject") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_one_time_link_expires_at" ON "one_time_link" ("expires_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "privacy_request" ("id" text not null, "kind" text check ("kind" in ('copy', 'erase')) not null, "contact" text null, "state" text check ("state" in ('asked', 'confirmed', 'waiting', 'working', 'done', 'failed')) not null default 'asked', "waits_for_orders" boolean not null default false, "person" text null, "source_states" jsonb null, "attempts" integer not null default 0, "next_attempt_at" timestamptz null, "done_at" timestamptz null, "file" text null, "file_ends_at" timestamptz null, "result" jsonb null, "old_customer_number" text null, "email_key" text null, "phone_key" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "privacy_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_deleted_at" ON "privacy_request" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_state_next_attempt_at" ON "privacy_request" ("state", "next_attempt_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_email_key" ON "privacy_request" ("email_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_phone_key" ON "privacy_request" ("phone_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_file_ends_at" ON "privacy_request" ("file_ends_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_privacy_request_done_at" ON "privacy_request" ("done_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "saved_dish" ("id" text not null, "customer_id" text not null, "dish_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "saved_dish_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_saved_dish_deleted_at" ON "saved_dish" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_saved_dish_customer_id_dish_id_unique" ON "saved_dish" ("customer_id", "dish_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_saved_dish_dish_id" ON "saved_dish" ("dish_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "stock_alert" ("id" text not null, "dish_id" text not null, "email" text not null, "confirmed_at" timestamptz null, "sent_at" timestamptz null, "stopped_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "stock_alert_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_deleted_at" ON "stock_alert" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_dish_id" ON "stock_alert" ("dish_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_email" ON "stock_alert" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_stock_alert_sent_at" ON "stock_alert" ("sent_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "blocked_address" cascade;`);

    this.addSql(`drop table if exists "customer_profile" cascade;`);

    this.addSql(`drop table if exists "message_refusal" cascade;`);

    this.addSql(`drop table if exists "newsletter_signup" cascade;`);

    this.addSql(`drop table if exists "one_time_link" cascade;`);

    this.addSql(`drop table if exists "privacy_request" cascade;`);

    this.addSql(`drop table if exists "saved_dish" cascade;`);

    this.addSql(`drop table if exists "stock_alert" cascade;`);
  }

}
