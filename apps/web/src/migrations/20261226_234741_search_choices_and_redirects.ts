import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."redirect_target" ADD VALUE 'gone';
  ALTER TYPE "public"."enum_redirects_type" ADD VALUE '307';
  ALTER TABLE "redirects" ALTER COLUMN "type" DROP NOT NULL;
  ALTER TABLE "pages" ADD COLUMN "meta_out_of_google" boolean DEFAULT false;
  ALTER TABLE "_pages_v" ADD COLUMN "version_meta_out_of_google" boolean DEFAULT false;
  ALTER TABLE "articles" ADD COLUMN "meta_out_of_google" boolean DEFAULT false;
  ALTER TABLE "_articles_v" ADD COLUMN "version_meta_out_of_google" boolean DEFAULT false;
  ALTER TABLE "topics" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "topics" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "topics" ADD COLUMN "meta_out_of_google" boolean DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "redirects" ALTER COLUMN "to_type" SET DATA TYPE text;
  ALTER TABLE "redirects" ALTER COLUMN "to_type" SET DEFAULT 'reference'::text;
  DROP TYPE "public"."redirect_target";
  CREATE TYPE "public"."redirect_target" AS ENUM('reference', 'shop', 'custom');
  ALTER TABLE "redirects" ALTER COLUMN "to_type" SET DEFAULT 'reference'::"public"."redirect_target";
  ALTER TABLE "redirects" ALTER COLUMN "to_type" SET DATA TYPE "public"."redirect_target" USING "to_type"::"public"."redirect_target";
  ALTER TABLE "redirects" ALTER COLUMN "type" SET DATA TYPE text;
  ALTER TABLE "redirects" ALTER COLUMN "type" SET DEFAULT '308'::text;
  DROP TYPE "public"."enum_redirects_type";
  CREATE TYPE "public"."enum_redirects_type" AS ENUM('308');
  ALTER TABLE "redirects" ALTER COLUMN "type" SET DEFAULT '308'::"public"."enum_redirects_type";
  ALTER TABLE "redirects" ALTER COLUMN "type" SET DATA TYPE "public"."enum_redirects_type" USING "type"::"public"."enum_redirects_type";
  ALTER TABLE "redirects" ALTER COLUMN "type" SET NOT NULL;
  ALTER TABLE "pages" DROP COLUMN "meta_out_of_google";
  ALTER TABLE "_pages_v" DROP COLUMN "version_meta_out_of_google";
  ALTER TABLE "articles" DROP COLUMN "meta_out_of_google";
  ALTER TABLE "_articles_v" DROP COLUMN "version_meta_out_of_google";
  ALTER TABLE "topics" DROP COLUMN "meta_title";
  ALTER TABLE "topics" DROP COLUMN "meta_description";
  ALTER TABLE "topics" DROP COLUMN "meta_out_of_google";`)
}
