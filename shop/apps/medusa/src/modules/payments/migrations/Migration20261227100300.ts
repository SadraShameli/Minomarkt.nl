import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227100300 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_mollie_payment_not_settled" ON "mollie_payment" ("state", "created_at") WHERE outcome = 'none' AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_mollie_payment_not_settled";`);
  }

}
