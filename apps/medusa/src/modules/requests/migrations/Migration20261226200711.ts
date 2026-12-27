import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200711 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "form_request" ("id" text not null, "form" text check ("form" in ('catering', 'contact', 'newsletter')) not null, "box" text check ("box" in ('active', 'doubtful', 'spam', 'trash')) not null, "read" boolean not null default false, "closed_at" timestamptz null, "assigned_to" text null, "revision" integer not null default 1, "name" text null, "email" text null, "phone" text null, "answers" jsonb not null, "page" text null, "repeat_key" text null, "last_touched_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "form_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_deleted_at" ON "form_request" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_box_created_at" ON "form_request" ("box", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_form_repeat_key" ON "form_request" ("form", "repeat_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_email" ON "form_request" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_phone" ON "form_request" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_closed_at" ON "form_request" ("closed_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_last_touched_at" ON "form_request" ("last_touched_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "form_request_event" ("id" text not null, "request_id" text not null, "action" text not null, "person" text null, "time" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "form_request_event_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_event_request_id" ON "form_request_event" ("request_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_event_deleted_at" ON "form_request_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_event_request_id_time" ON "form_request_event" ("request_id", "time") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "form_request_event" add constraint "form_request_event_request_id_foreign" foreign key ("request_id") references "form_request" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "form_request_event" drop constraint if exists "form_request_event_request_id_foreign";`);

    this.addSql(`drop table if exists "form_request" cascade;`);

    this.addSql(`drop table if exists "form_request_event" cascade;`);
  }

}
