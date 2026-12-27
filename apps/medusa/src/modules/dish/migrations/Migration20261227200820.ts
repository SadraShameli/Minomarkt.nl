import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227200820 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "dish_term" drop constraint if exists "dish_term_kind_address_unique";`);
    this.addSql(`alter table if exists "dish_details" drop constraint if exists "dish_details_product_id_unique";`);
    this.addSql(`create table if not exists "catalogue_version" ("id" text not null, "subject" text check ("subject" in ('dish', 'package')) not null, "product_id" text not null, "number" integer not null, "content" jsonb not null, "person" text null, "saved_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "catalogue_version_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_catalogue_version_deleted_at" ON "catalogue_version" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_catalogue_version_product_id_saved_at" ON "catalogue_version" ("product_id", "saved_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "dish_details" ("id" text not null, "product_id" text not null, "available" boolean not null default true, "position" integer not null default 0, "packaged" boolean null, "usage_text" text null, "deposit_cents" integer not null default 0, "preorder_day" text null, "order_until" timestamptz null, "unit" text check ("unit" in ('piece', 'kilo')) not null default 'piece', "low_stock_at" integer null, "one_per_order" boolean not null default false, "mail_note" text null, "hidden" boolean not null default false, "related_title" text null, "related_text" text null, "related_button" text null, "related_address" text null, "related_new_tab" boolean not null default false, "extras" text[] not null default '{}', "allergens_checked_by" text null, "allergens_checked_at" timestamptz null, "off_until" timestamptz null, "off_by" text null, "publish_at" timestamptz null, "search_title" text null, "search_description" text null, "sales_rank" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "dish_details_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_dish_details_product_id_unique" ON "dish_details" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_deleted_at" ON "dish_details" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_off_until" ON "dish_details" ("off_until") WHERE off_until IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_details_publish_at" ON "dish_details" ("publish_at") WHERE publish_at IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "dish_term" ("id" text not null, "kind" text check ("kind" in ('allergen', 'ingredient', 'diet')) not null, "name" text not null, "address" text not null, "description" text null, "position" integer not null default 0, "reported_address" text null, "old_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "dish_term_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_dish_term_deleted_at" ON "dish_term" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_dish_term_kind_address_unique" ON "dish_term" ("kind", "address") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "price_change" ("id" text not null, "variant_id" text not null, "price_cents" integer not null, "offer_cents" integer null, "valid_from" timestamptz not null, "valid_to" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "price_change_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_price_change_deleted_at" ON "price_change" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_price_change_variant_id_valid_from" ON "price_change" ("variant_id", "valid_from") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "catalogue_version" cascade;`);

    this.addSql(`drop table if exists "dish_details" cascade;`);

    this.addSql(`drop table if exists "dish_term" cascade;`);

    this.addSql(`drop table if exists "price_change" cascade;`);
  }

}
