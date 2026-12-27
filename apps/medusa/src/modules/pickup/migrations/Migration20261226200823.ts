import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226200823 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "pickup_day" drop constraint if exists "pickup_day_day_unique";`);
    this.addSql(`alter table if exists "pickup_booking" drop constraint if exists "pickup_booking_order_id_unique";`);
    this.addSql(`alter table if exists "pickup_booking" drop constraint if exists "pickup_booking_cart_id_unique";`);
    this.addSql(`create table if not exists "pickup_booking" ("id" text not null, "day" text not null, "starts_at" timestamptz not null, "ends_at" timestamptz not null, "cart_id" text null, "order_id" text null, "hold_until" timestamptz null, "state" text check ("state" in ('active', 'freed')) not null default 'active', "over_limit" boolean not null default false, "person" text null, "last_move" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_booking_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_deleted_at" ON "pickup_booking" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_booking_cart_id_unique" ON "pickup_booking" ("cart_id") WHERE state = 'active' AND deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_booking_order_id_unique" ON "pickup_booking" ("order_id") WHERE state = 'active' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_day_starts_at" ON "pickup_booking" ("day", "starts_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_hold_until" ON "pickup_booking" ("hold_until") WHERE state = 'active' AND hold_until IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_of_order" ON "pickup_booking" ("order_id") WHERE order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_starts_at" ON "pickup_booking" ("starts_at") WHERE state = 'active' AND order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_ends_at" ON "pickup_booking" ("ends_at") WHERE state = 'active' AND order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_last_move" ON "pickup_booking" ("updated_at") WHERE last_move IS NOT NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "pickup_day" ("id" text not null, "day" text not null, "closed" boolean not null default false, "closed_at" timestamptz null, "opens" text null, "closes" text null, "reason" text null, "person" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "pickup_day_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_pickup_day_day_unique" ON "pickup_day" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_day_deleted_at" ON "pickup_day" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "pickup_booking" cascade;`);

    this.addSql(`drop table if exists "pickup_day" cascade;`);
  }

}
