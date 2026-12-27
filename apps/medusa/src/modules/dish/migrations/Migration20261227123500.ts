import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227123500 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "local_address" ("id" text not null, "kind" text check ("kind" in ('allergen', 'ingredient', 'diet', 'category', 'dish', 'package', 'tag')) not null, "thing_id" text not null, "locale" text check ("locale" in ('nl', 'en', 'de', 'tr', 'ar', 'fa', 'pl', 'uk')) not null, "address" text not null, "is_current" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "local_address_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_local_address_deleted_at" ON "local_address" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_local_address_kind_locale_address_unique" ON "local_address" ("kind", "locale", "address") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_local_address_thing_id" ON "local_address" ("thing_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "local_address" cascade;`);
  }

}
