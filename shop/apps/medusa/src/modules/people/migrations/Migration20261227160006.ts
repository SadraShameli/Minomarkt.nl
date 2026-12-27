import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160006 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_profile_updated_at" ON "customer_profile" ("updated_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_message_refusal_stop_key";`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_customer_profile_updated_at";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_refusal_stop_key" ON "message_refusal" ("stop_key") WHERE deleted_at IS NULL;`);
  }

}
