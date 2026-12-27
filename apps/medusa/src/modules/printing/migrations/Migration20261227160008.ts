import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160008 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_last_done" ON "print_job" ("updated_at") WHERE state IN ('submitted', 'cancelled') AND deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_print_job_event_job_id_time";`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_print_job_last_done";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_print_job_event_job_id_time" ON "print_job_event" ("job_id", "time") WHERE deleted_at IS NULL;`);
  }

}
