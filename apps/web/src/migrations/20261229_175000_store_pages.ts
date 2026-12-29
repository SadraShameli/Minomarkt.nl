import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "page_links" ADD COLUMN "butcher_id" integer;
  ALTER TABLE "page_links" ADD COLUMN "bread_id" integer;
  ALTER TABLE "page_links" ADD COLUMN "parcels_id" integer;
  ALTER TABLE "_page_links_v" ADD COLUMN "version_butcher_id" integer;
  ALTER TABLE "_page_links_v" ADD COLUMN "version_bread_id" integer;
  ALTER TABLE "_page_links_v" ADD COLUMN "version_parcels_id" integer;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_butcher_id_pages_id_fk" FOREIGN KEY ("butcher_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_bread_id_pages_id_fk" FOREIGN KEY ("bread_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_parcels_id_pages_id_fk" FOREIGN KEY ("parcels_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_butcher_id_pages_id_fk" FOREIGN KEY ("version_butcher_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_bread_id_pages_id_fk" FOREIGN KEY ("version_bread_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_parcels_id_pages_id_fk" FOREIGN KEY ("version_parcels_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "page_links_butcher_idx" ON "page_links" USING btree ("butcher_id");
  CREATE INDEX "page_links_bread_idx" ON "page_links" USING btree ("bread_id");
  CREATE INDEX "page_links_parcels_idx" ON "page_links" USING btree ("parcels_id");
  CREATE INDEX "_page_links_v_version_version_butcher_idx" ON "_page_links_v" USING btree ("version_butcher_id");
  CREATE INDEX "_page_links_v_version_version_bread_idx" ON "_page_links_v" USING btree ("version_bread_id");
  CREATE INDEX "_page_links_v_version_version_parcels_idx" ON "_page_links_v" USING btree ("version_parcels_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "page_links" DROP CONSTRAINT "page_links_butcher_id_pages_id_fk";
  
  ALTER TABLE "page_links" DROP CONSTRAINT "page_links_bread_id_pages_id_fk";
  
  ALTER TABLE "page_links" DROP CONSTRAINT "page_links_parcels_id_pages_id_fk";
  
  ALTER TABLE "_page_links_v" DROP CONSTRAINT "_page_links_v_version_butcher_id_pages_id_fk";
  
  ALTER TABLE "_page_links_v" DROP CONSTRAINT "_page_links_v_version_bread_id_pages_id_fk";
  
  ALTER TABLE "_page_links_v" DROP CONSTRAINT "_page_links_v_version_parcels_id_pages_id_fk";
  
  DROP INDEX "page_links_butcher_idx";
  DROP INDEX "page_links_bread_idx";
  DROP INDEX "page_links_parcels_idx";
  DROP INDEX "_page_links_v_version_version_butcher_idx";
  DROP INDEX "_page_links_v_version_version_bread_idx";
  DROP INDEX "_page_links_v_version_version_parcels_idx";
  ALTER TABLE "page_links" DROP COLUMN "butcher_id";
  ALTER TABLE "page_links" DROP COLUMN "bread_id";
  ALTER TABLE "page_links" DROP COLUMN "parcels_id";
  ALTER TABLE "_page_links_v" DROP COLUMN "version_butcher_id";
  ALTER TABLE "_page_links_v" DROP COLUMN "version_bread_id";
  ALTER TABLE "_page_links_v" DROP COLUMN "version_parcels_id";`)
}
