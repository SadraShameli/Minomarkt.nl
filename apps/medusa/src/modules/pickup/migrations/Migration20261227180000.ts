import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227180000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "pickup_booking" add column if not exists "last_move" jsonb null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_pickup_booking_last_move" ON "pickup_booking" ("updated_at") WHERE last_move IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_pickup_booking_last_move";`);
    this.addSql(`alter table if exists "pickup_booking" drop column if exists "last_move";`);
  }

}
