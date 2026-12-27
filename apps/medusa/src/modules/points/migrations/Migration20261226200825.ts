import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200825 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "points_entry" drop constraint if exists "points_entry_key_unique";`);
    this.addSql(`create table if not exists "points_entry" ("id" text not null, "customer_id" text not null, "order_id" text null, "kind" text check ("kind" in ('earned', 'redeemed', 'reversed', 'restored', 'expired', 'manual')) not null, "cause" text not null, "points" integer not null, "state" text check ("state" in ('pending', 'held', 'final', 'void')) not null, "cart_id" text null, "hold_until" timestamptz null, "point_value" integer null, "expires_at" timestamptz null, "reason" text null, "person" text null, "key" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "points_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_points_entry_key_unique" ON "points_entry" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_deleted_at" ON "points_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_customer_id_state" ON "points_entry" ("customer_id", "state") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_order_id" ON "points_entry" ("order_id") WHERE order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_cart_id" ON "points_entry" ("cart_id") WHERE cart_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_hold_until" ON "points_entry" ("hold_until") WHERE state = 'held' AND hold_until IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_expires_at" ON "points_entry" ("expires_at") WHERE expires_at IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_points_entry_kind_created_at" ON "points_entry" ("kind", "created_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "points_entry" cascade;`);
  }

}
