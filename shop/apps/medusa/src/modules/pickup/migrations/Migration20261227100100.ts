import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227100100 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_of_order" ON "pickup_booking" ("order_id") WHERE order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_starts_at" ON "pickup_booking" ("starts_at") WHERE state = 'active' AND order_id IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_ends_at" ON "pickup_booking" ("ends_at") WHERE state = 'active' AND order_id IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_pickup_booking_of_order";`);
    this.addSql(`drop index if exists "IDX_pickup_booking_starts_at";`);
    this.addSql(`drop index if exists "IDX_pickup_booking_ends_at";`);
  }

}
