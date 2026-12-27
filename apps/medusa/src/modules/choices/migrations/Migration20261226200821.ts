import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200821 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "dish_choice_group" drop constraint if exists "dish_choice_group_product_id_group_id_unique";`);
    this.addSql(`alter table if exists "dish_choice" drop constraint if exists "dish_choice_product_id_choice_id_unique";`);
    this.addSql(`create table if not exists "choice_group" ("id" text not null, "title" text not null, "staff_name" text not null, "help_text" text null, "kind" text check ("kind" in ('single', 'multiple')) not null, "required" boolean not null default false, "minimum" integer not null default 0, "maximum" integer not null default 0, "shown_when_group_id" text null, "shown_when_choice_ids" text[] not null default '{}', "position" integer not null default 0, "old_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "choice_group_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_deleted_at" ON "choice_group" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_position" ON "choice_group" ("position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_shown_when_group_id" ON "choice_group" ("shown_when_group_id") WHERE shown_when_group_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_old_id" ON "choice_group" ("old_id") WHERE old_id IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "choice" ("id" text not null, "group_id" text not null, "label" text not null, "short_text" text null, "variant_id" text not null, "preselected" boolean not null default false, "available" boolean not null default true, "off_until" timestamptz null, "off_by" text null, "position" integer not null default 0, "old_short_name" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "choice_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_group_id" ON "choice" ("group_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_deleted_at" ON "choice" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_variant_id" ON "choice" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_available" ON "choice" ("available") WHERE available = false AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_off_until" ON "choice" ("off_until") WHERE off_until IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_choice_old_short_name" ON "choice" ("old_short_name") WHERE old_short_name IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "dish_choice" ("id" text not null, "product_id" text not null, "choice_id" text not null, "available" boolean null, "price_cents" integer null, "label" text null, "variant_id" text null, "off_until" timestamptz null, "off_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "dish_choice_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_choice_id" ON "dish_choice" ("choice_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_deleted_at" ON "dish_choice" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_dish_choice_product_id_choice_id_unique" ON "dish_choice" ("product_id", "choice_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_variant_id" ON "dish_choice" ("variant_id") WHERE variant_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_available" ON "dish_choice" ("available") WHERE available = false AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_off_until" ON "dish_choice" ("off_until") WHERE off_until IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "dish_choice_group" ("id" text not null, "product_id" text not null, "group_id" text not null, "position" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "dish_choice_group_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_group_group_id" ON "dish_choice_group" ("group_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_choice_group_deleted_at" ON "dish_choice_group" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_dish_choice_group_product_id_group_id_unique" ON "dish_choice_group" ("product_id", "group_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "choice" add constraint "choice_group_id_foreign" foreign key ("group_id") references "choice_group" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table if exists "dish_choice" add constraint "dish_choice_choice_id_foreign" foreign key ("choice_id") references "choice" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table if exists "dish_choice_group" add constraint "dish_choice_group_group_id_foreign" foreign key ("group_id") references "choice_group" ("id") on update cascade on delete cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "choice" drop constraint if exists "choice_group_id_foreign";`);

    this.addSql(`alter table if exists "dish_choice_group" drop constraint if exists "dish_choice_group_group_id_foreign";`);

    this.addSql(`alter table if exists "dish_choice" drop constraint if exists "dish_choice_choice_id_foreign";`);

    this.addSql(`drop table if exists "choice_group" cascade;`);

    this.addSql(`drop table if exists "choice" cascade;`);

    this.addSql(`drop table if exists "dish_choice" cascade;`);

    this.addSql(`drop table if exists "dish_choice_group" cascade;`);
  }

}
