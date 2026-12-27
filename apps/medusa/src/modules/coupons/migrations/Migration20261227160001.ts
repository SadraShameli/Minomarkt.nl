import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160001 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_coupon_use_email_key";`);
    this.addSql(`drop index if exists "IDX_coupon_use_phone_key";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_email_key" ON "coupon_use" ("email_key") WHERE email_key IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_coupon_use_phone_key" ON "coupon_use" ("phone_key") WHERE phone_key IS NOT NULL AND deleted_at IS NULL;`);
  }

}
