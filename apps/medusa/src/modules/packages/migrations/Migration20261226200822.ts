import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200822 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "package_details" drop constraint if exists "package_details_product_id_unique";`);
    this.addSql(`create table if not exists "package_details" ("id" text not null, "product_id" text not null, "subtitle" text null, "square_photo" jsonb null, "price_rule" text check ("price_rule" in ('sum', 'percent', 'fixed_discount', 'fixed_price')) not null default 'sum', "value" integer not null default 0, "position" integer not null default 0, "publish_at" timestamptz null, "search_title" text null, "search_description" text null, "sales_rank" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "package_details_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_package_details_product_id_unique" ON "package_details" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_deleted_at" ON "package_details" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_position" ON "package_details" ("position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_publish_at" ON "package_details" ("publish_at") WHERE publish_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_details_sales_rank" ON "package_details" ("sales_rank") WHERE sales_rank IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "package_item" ("id" text not null, "package_id" text not null, "product_id" text not null, "amount" integer not null default 1, "position" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "package_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_item_deleted_at" ON "package_item" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_item_package_id_position" ON "package_item" ("package_id", "position") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_item_product_id" ON "package_item" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "package_details" cascade;`);

    this.addSql(`drop table if exists "package_item" cascade;`);
  }

}
