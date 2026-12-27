import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227160010 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_message_person";`);
    this.addSql(`drop index if exists "IDX_message_receiver";`);
    this.addSql(`drop index if exists "IDX_message_service_number";`);
    this.addSql(`drop index if exists "IDX_message_sms_to_follow";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_person" ON "message" ("person") WHERE person IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_receiver" ON "message" ("receiver") WHERE receiver IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_service_number" ON "message" ("service_number") WHERE service_number IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_created_at" ON "message" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_last_sent" ON "message" ("channel", "sent_at") WHERE state = 'sent' AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_last_error" ON "message" ("channel", "updated_at") WHERE last_error IS NOT NULL AND deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_job_run_job_started_at";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_run_job_complete_started_at" ON "job_run" ("job", "complete", "started_at") WHERE deleted_at IS NULL;`);
    this.addSql(`drop index if exists "IDX_report_file_person";`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_job_run_job_complete_started_at";`);
    this.addSql(`drop index if exists "IDX_message_last_error";`);
    this.addSql(`drop index if exists "IDX_message_last_sent";`);
    this.addSql(`drop index if exists "IDX_message_created_at";`);
    this.addSql(`drop index if exists "IDX_message_service_number";`);
    this.addSql(`drop index if exists "IDX_message_receiver";`);
    this.addSql(`drop index if exists "IDX_message_person";`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_person" ON "message" ("person") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_receiver" ON "message" ("receiver") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_service_number" ON "message" ("service_number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_message_sms_to_follow" ON "message" ("sent_at") WHERE channel = 'sms' AND state = 'sent' AND result IS NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_job_run_job_started_at" ON "job_run" ("job", "started_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_report_file_person" ON "report_file" ("person") WHERE deleted_at IS NULL;`);
  }

}
