import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200706 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "setting" drop constraint if exists "setting_group_unique";`);
    this.addSql(`alter table if exists "search_word" drop constraint if exists "search_word_day_words_unique";`);
    this.addSql(`alter table if exists "outside_copy" drop constraint if exists "outside_copy_service_subject_unique";`);
    this.addSql(`alter table if exists "message" drop constraint if exists "message_key_unique";`);
    this.addSql(`alter table if exists "job_run" drop constraint if exists "job_run_job_turn_unique";`);
    this.addSql(`create table if not exists "job_run" ("id" text not null, "job" text not null, "turn" text not null, "started_at" timestamptz not null, "finished_at" timestamptz null, "complete" boolean not null default false, "result" jsonb null, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "job_run_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_run_deleted_at" ON "job_run" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_job_run_job_turn_unique" ON "job_run" ("job", "turn") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_run_job_complete_started_at" ON "job_run" ("job", "complete", "started_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "message" ("id" text not null, "key" text not null, "kind" text not null, "channel" text check ("channel" in ('email', 'sms', 'telegram', 'dashboard')) not null, "place" text null, "receiver" text null, "subject" text not null, "person" text null, "values" text null, "about" text[] not null default '{}', "state" text check ("state" in ('open', 'sending', 'sent', 'failed', 'not_needed')) not null default 'open', "result" text null, "due_at" timestamptz not null, "lease_until" timestamptz null, "sent_at" timestamptz null, "service_number" text null, "attempts" integer not null default 0, "last_error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "message_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_message_key_unique" ON "message" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_deleted_at" ON "message" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_state_due_at" ON "message" ("state", "due_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_subject" ON "message" ("subject") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_stock_below" ON "message" ("key") WHERE kind = 'stock_below' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_kind_created_at" ON "message" ("kind", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_sent_with_values" ON "message" ("sent_at") WHERE state = 'sent' AND values IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_person" ON "message" ("person") WHERE person IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_about" ON "message" USING GIN ("about") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_receiver" ON "message" ("receiver") WHERE receiver IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_service_number" ON "message" ("service_number") WHERE service_number IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_created_at" ON "message" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_last_sent" ON "message" ("channel", "sent_at") WHERE state = 'sent' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_last_error" ON "message" ("channel", "updated_at") WHERE last_error IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "outside_copy" ("id" text not null, "service" text check ("service" in ('algolia', 'algolia_orders', 'google_analytics', 'merchant', 'business_profile', 'brevo')) not null, "subject" text not null, "fingerprint" text null, "sent_at" timestamptz null, "attempts" integer not null default 0, "next_attempt_at" timestamptz null, "failing_since" timestamptz null, "lease_until" timestamptz null, "asked_again" boolean not null default false, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "outside_copy_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_outside_copy_deleted_at" ON "outside_copy" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_outside_copy_service_subject_unique" ON "outside_copy" ("service", "subject") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_outside_copy_service_next_attempt_at" ON "outside_copy" ("service", "next_attempt_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_outside_copy_service_lease_until" ON "outside_copy" ("service", "lease_until") WHERE lease_until IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "report_file" ("id" text not null, "kind" text not null, "name" text null, "file_type" text null, "content" text null, "person" text not null, "state" text check ("state" in ('working', 'ready', 'failed')) not null default 'working', "made_at" timestamptz null, "ends_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "report_file_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_report_file_deleted_at" ON "report_file" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_report_file_ends_at" ON "report_file" ("ends_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "search_word" ("id" text not null, "day" text not null, "words" text not null, "results" integer not null, "times" integer not null default 1, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "search_word_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_search_word_deleted_at" ON "search_word" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_search_word_day_words_unique" ON "search_word" ("day", "words") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "setting" ("id" text not null, "group" text check ("group" in ('company', 'hours', 'restaurant', 'ordering', 'pickup', 'points', 'welcome', 'reviews', 'newsletter', 'messages', 'telegram', 'printing', 'google', 'search', 'errors', 'keys', 'running')) not null, "content" jsonb not null, "encrypted_keys" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "setting_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_setting_group_unique" ON "setting" ("group") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_setting_deleted_at" ON "setting" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "setting_version" ("id" text not null, "group" text check ("group" in ('company', 'hours', 'restaurant', 'ordering', 'pickup', 'points', 'welcome', 'reviews', 'newsletter', 'messages', 'telegram', 'printing', 'google', 'search', 'errors', 'keys', 'running')) not null, "content" jsonb not null, "person" text null, "reason" text null, "time" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "setting_version_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_setting_version_deleted_at" ON "setting_version" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_setting_version_group_time" ON "setting_version" ("group", "time") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "job_run" cascade;`);

    this.addSql(`drop table if exists "message" cascade;`);

    this.addSql(`drop table if exists "outside_copy" cascade;`);

    this.addSql(`drop table if exists "report_file" cascade;`);

    this.addSql(`drop table if exists "search_word" cascade;`);

    this.addSql(`drop table if exists "setting" cascade;`);

    this.addSql(`drop table if exists "setting_version" cascade;`);
  }

}
