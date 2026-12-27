import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200824 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "coupon_use" drop constraint if exists "coupon_use_order_id_promotion_id_unique";`);
    this.addSql(`alter table if exists "coupon_use" drop constraint if exists "coupon_use_cart_id_promotion_id_unique";`);
    this.addSql(`alter table if exists "coupon_rule" drop constraint if exists "coupon_rule_promotion_id_unique";`);
    this.addSql(`create table if not exists "coupon_rule" ("id" text not null, "promotion_id" text not null, "minimum_cents" integer null, "maximum_cents" integer null, "not_with_offers" boolean not null default false, "only_dishes" text[] not null default '{}', "only_categories" text[] not null default '{}', "not_dishes" text[] not null default '{}', "not_categories" text[] not null default '{}', "max_items" integer null, "allowed_emails" text null, "stands_alone" boolean not null default false, "times_per_person" integer null, "times_in_total" integer null, "welcome_offer" boolean not null default false, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "coupon_rule_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_coupon_rule_promotion_id_unique" ON "coupon_rule" ("promotion_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_rule_deleted_at" ON "coupon_rule" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_rule_welcome_offer" ON "coupon_rule" ("welcome_offer") WHERE welcome_offer = true AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "coupon_use" ("id" text not null, "promotion_id" text not null, "cart_id" text null, "order_id" text null, "customer_id" text null, "email_key" text null, "phone_key" text null, "state" text check ("state" in ('held', 'used', 'given_back')) not null default 'held', "hold_until" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "coupon_use_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_deleted_at" ON "coupon_use" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_coupon_use_cart_id_promotion_id_unique" ON "coupon_use" ("cart_id", "promotion_id") WHERE state <> 'given_back' AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_coupon_use_order_id_promotion_id_unique" ON "coupon_use" ("order_id", "promotion_id") WHERE state <> 'given_back' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_promotion_id_customer_id" ON "coupon_use" ("promotion_id", "customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_promotion_id_email_key" ON "coupon_use" ("promotion_id", "email_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_promotion_id_phone_key" ON "coupon_use" ("promotion_id", "phone_key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_customer_id" ON "coupon_use" ("customer_id") WHERE customer_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_email_key" ON "coupon_use" ("email_key") WHERE email_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_phone_key" ON "coupon_use" ("phone_key") WHERE phone_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_hold_until" ON "coupon_use" ("hold_until") WHERE state = 'held' AND hold_until IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "coupon_rule" cascade;`);

    this.addSql(`drop table if exists "coupon_use" cascade;`);
  }

}
