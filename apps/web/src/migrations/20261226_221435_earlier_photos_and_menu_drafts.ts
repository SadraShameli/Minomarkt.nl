import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_menus_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__menus_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "earlier_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" numeric NOT NULL,
  	"alternative_text" varchar,
  	"only_decoration" boolean,
  	"photo_focal_x" numeric,
  	"photo_focal_y" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric
  );
  
  ALTER TABLE "menus_items" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "menus_items" ALTER COLUMN "kind" DROP NOT NULL;
  ALTER TABLE "menus" ALTER COLUMN "place" DROP NOT NULL;
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "text" DROP NOT NULL;
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "kind" DROP NOT NULL;
  ALTER TABLE "_menus_v" ALTER COLUMN "version_place" DROP NOT NULL;
  ALTER TABLE "menus" ADD COLUMN "_status" "enum_menus_status" DEFAULT 'draft';
  ALTER TABLE "_menus_v" ADD COLUMN "version__status" "enum__menus_v_version_status" DEFAULT 'draft';
  ALTER TABLE "_menus_v" ADD COLUMN "latest" boolean;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "earlier_photos_id" integer;
  CREATE INDEX "earlier_photos_photo_id_idx" ON "earlier_photos" USING btree ("photo_id");
  CREATE INDEX "earlier_photos_updated_at_idx" ON "earlier_photos" USING btree ("updated_at");
  CREATE INDEX "earlier_photos_created_at_idx" ON "earlier_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "earlier_photos_filename_idx" ON "earlier_photos" USING btree ("filename");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_earlier_photos_fk" FOREIGN KEY ("earlier_photos_id") REFERENCES "public"."earlier_photos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "menus__status_idx" ON "menus" USING btree ("_status");
  CREATE INDEX "_menus_v_version_version__status_idx" ON "_menus_v" USING btree ("version__status");
  CREATE INDEX "_menus_v_latest_idx" ON "_menus_v" USING btree ("latest");
  CREATE INDEX "payload_locked_documents_rels_earlier_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("earlier_photos_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "earlier_photos" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "earlier_photos" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_earlier_photos_fk";
  
  DROP INDEX "menus__status_idx";
  DROP INDEX "_menus_v_version_version__status_idx";
  DROP INDEX "_menus_v_latest_idx";
  DROP INDEX "payload_locked_documents_rels_earlier_photos_id_idx";
  ALTER TABLE "menus_items" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "menus_items" ALTER COLUMN "kind" SET NOT NULL;
  ALTER TABLE "menus" ALTER COLUMN "place" SET NOT NULL;
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "text" SET NOT NULL;
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "kind" SET NOT NULL;
  ALTER TABLE "_menus_v" ALTER COLUMN "version_place" SET NOT NULL;
  ALTER TABLE "menus" DROP COLUMN "_status";
  ALTER TABLE "_menus_v" DROP COLUMN "version__status";
  ALTER TABLE "_menus_v" DROP COLUMN "latest";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "earlier_photos_id";
  DROP TYPE "public"."enum_menus_status";
  DROP TYPE "public"."enum__menus_v_version_status";`)
}
