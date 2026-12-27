import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160009 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_form_request_event_request_id_time";`);
  }

  override async down(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_form_request_event_request_id_time" ON "form_request_event" ("request_id", "time") WHERE deleted_at IS NULL;`);
  }

}
