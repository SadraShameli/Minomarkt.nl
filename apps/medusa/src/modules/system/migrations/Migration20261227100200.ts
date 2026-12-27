import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227100200 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_kind_created_at" ON "message" ("kind", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_sent_with_values" ON "message" ("sent_at") WHERE state = 'sent' AND values IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_sms_to_follow" ON "message" ("sent_at") WHERE channel = 'sms' AND state = 'sent' AND result IS NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_outside_copy_service_lease_until" ON "outside_copy" ("service", "lease_until") WHERE lease_until IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_message_kind_created_at";`);
    this.addSql(`drop index if exists "IDX_message_sent_with_values";`);
    this.addSql(`drop index if exists "IDX_message_sms_to_follow";`);
    this.addSql(`drop index if exists "IDX_outside_copy_service_lease_until";`);
  }

}
