import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200708 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "print_job" drop constraint if exists "print_job_in_hand_unique";`);
    this.addSql(`alter table if exists "print_job" drop constraint if exists "print_job_request_id_unique";`);
    this.addSql(`create table if not exists "print_station" ("id" text not null, "name" text not null, "paper" text check ("paper" in ('a4', 'thermal')) not null, "key_hash" text not null, "last_seen_at" timestamptz null, "on" boolean not null default true, "message" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "print_station_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_station_deleted_at" ON "print_station" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "print_job" ("id" text not null, "request_id" text not null, "order_id" text not null, "station_id" text null, "state" text check ("state" in ('held', 'queued', 'claimed', 'submitting', 'submitted', 'failed', 'uncertain', 'cancelled')) not null, "attempt" integer not null default 0, "lease_hash" text null, "lease_until" timestamptz null, "receipt" jsonb null, "fingerprint" text null, "message" text null, "printer_number" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "print_job_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_print_job_request_id_unique" ON "print_job" ("request_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_station_id" ON "print_job" ("station_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_deleted_at" ON "print_job" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_print_job_in_hand_unique" ON "print_job" ("station_id") WHERE state IN ('claimed', 'submitting') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_order_id" ON "print_job" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_state_created_at" ON "print_job" ("state", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_last_done" ON "print_job" ("updated_at") WHERE state IN ('submitted', 'cancelled') AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "print_job_event" ("id" text not null, "job_id" text not null, "state" text check ("state" in ('held', 'queued', 'claimed', 'submitting', 'submitted', 'failed', 'uncertain', 'cancelled')) not null, "attempt" integer not null, "time" timestamptz not null, "message" text null, "person" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "print_job_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_event_job_id" ON "print_job_event" ("job_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_event_deleted_at" ON "print_job_event" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "print_job" add constraint "print_job_station_id_foreign" foreign key ("station_id") references "print_station" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table if exists "print_job_event" add constraint "print_job_event_job_id_foreign" foreign key ("job_id") references "print_job" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "print_job" drop constraint if exists "print_job_station_id_foreign";`);

    this.addSql(`alter table if exists "print_job_event" drop constraint if exists "print_job_event_job_id_foreign";`);

    this.addSql(`drop table if exists "print_station" cascade;`);

    this.addSql(`drop table if exists "print_job" cascade;`);

    this.addSql(`drop table if exists "print_job_event" cascade;`);
  }

}
