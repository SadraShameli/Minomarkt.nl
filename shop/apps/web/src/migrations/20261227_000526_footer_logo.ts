import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "footer" ADD COLUMN "large_logo_id" integer;
  ALTER TABLE "_footer_v" ADD COLUMN "version_large_logo_id" integer;
  ALTER TABLE "footer" ADD CONSTRAINT "footer_large_logo_id_media_id_fk" FOREIGN KEY ("large_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_footer_v" ADD CONSTRAINT "_footer_v_version_large_logo_id_media_id_fk" FOREIGN KEY ("version_large_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "footer_large_logo_idx" ON "footer" USING btree ("large_logo_id");
  CREATE INDEX "_footer_v_version_version_large_logo_idx" ON "_footer_v" USING btree ("version_large_logo_id");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "footer" DROP CONSTRAINT "footer_large_logo_id_media_id_fk";
  
  ALTER TABLE "_footer_v" DROP CONSTRAINT "_footer_v_version_large_logo_id_media_id_fk";
  
  DROP INDEX "footer_large_logo_idx";
  DROP INDEX "_footer_v_version_version_large_logo_idx";
  ALTER TABLE "footer" DROP COLUMN "large_logo_id";
  ALTER TABLE "_footer_v" DROP COLUMN "version_large_logo_id";`);
}
