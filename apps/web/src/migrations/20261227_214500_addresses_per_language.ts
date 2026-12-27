import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_locales" ADD COLUMN "address" varchar;
  INSERT INTO "pages_locales" ("address", "_locale", "_parent_id") SELECT "address", 'nl'::"_locales", "id" FROM "pages" WHERE "address" IS NOT NULL ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "address" = EXCLUDED."address";
  DROP INDEX "pages_address_idx";
  ALTER TABLE "pages" DROP COLUMN "address";
  CREATE UNIQUE INDEX "pages_address_idx" ON "pages_locales" USING btree ("address","_locale");
  ALTER TABLE "_pages_v_locales" ADD COLUMN "version_address" varchar;
  INSERT INTO "_pages_v_locales" ("version_address", "_locale", "_parent_id") SELECT "version_address", 'nl'::"_locales", "id" FROM "_pages_v" WHERE "version_address" IS NOT NULL ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "version_address" = EXCLUDED."version_address";
  DROP INDEX "_pages_v_version_version_address_idx";
  ALTER TABLE "_pages_v" DROP COLUMN "version_address";
  CREATE INDEX "_pages_v_version_version_address_idx" ON "_pages_v_locales" USING btree ("version_address","_locale");
  ALTER TABLE "articles_locales" ADD COLUMN "address" varchar;
  INSERT INTO "articles_locales" ("address", "_locale", "_parent_id") SELECT "address", 'nl'::"_locales", "id" FROM "articles" WHERE "address" IS NOT NULL ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "address" = EXCLUDED."address";
  DROP INDEX "articles_address_idx";
  ALTER TABLE "articles" DROP COLUMN "address";
  CREATE UNIQUE INDEX "articles_address_idx" ON "articles_locales" USING btree ("address","_locale");
  ALTER TABLE "_articles_v_locales" ADD COLUMN "version_address" varchar;
  INSERT INTO "_articles_v_locales" ("version_address", "_locale", "_parent_id") SELECT "version_address", 'nl'::"_locales", "id" FROM "_articles_v" WHERE "version_address" IS NOT NULL ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "version_address" = EXCLUDED."version_address";
  DROP INDEX "_articles_v_version_version_address_idx";
  ALTER TABLE "_articles_v" DROP COLUMN "version_address";
  CREATE INDEX "_articles_v_version_version_address_idx" ON "_articles_v_locales" USING btree ("version_address","_locale");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages" ADD COLUMN "address" varchar;
  UPDATE "pages" SET "address" = "words"."address" FROM "pages_locales" "words" WHERE "words"."_parent_id" = "pages"."id" AND "words"."_locale" = 'nl';
  DROP INDEX "pages_address_idx";
  ALTER TABLE "pages_locales" DROP COLUMN "address";
  CREATE UNIQUE INDEX "pages_address_idx" ON "pages" USING btree ("address");
  ALTER TABLE "_pages_v" ADD COLUMN "version_address" varchar;
  UPDATE "_pages_v" SET "version_address" = "words"."version_address" FROM "_pages_v_locales" "words" WHERE "words"."_parent_id" = "_pages_v"."id" AND "words"."_locale" = 'nl';
  DROP INDEX "_pages_v_version_version_address_idx";
  ALTER TABLE "_pages_v_locales" DROP COLUMN "version_address";
  CREATE INDEX "_pages_v_version_version_address_idx" ON "_pages_v" USING btree ("version_address");
  ALTER TABLE "articles" ADD COLUMN "address" varchar;
  UPDATE "articles" SET "address" = "words"."address" FROM "articles_locales" "words" WHERE "words"."_parent_id" = "articles"."id" AND "words"."_locale" = 'nl';
  DROP INDEX "articles_address_idx";
  ALTER TABLE "articles_locales" DROP COLUMN "address";
  CREATE UNIQUE INDEX "articles_address_idx" ON "articles" USING btree ("address");
  ALTER TABLE "_articles_v" ADD COLUMN "version_address" varchar;
  UPDATE "_articles_v" SET "version_address" = "words"."version_address" FROM "_articles_v_locales" "words" WHERE "words"."_parent_id" = "_articles_v"."id" AND "words"."_locale" = 'nl';
  DROP INDEX "_articles_v_version_version_address_idx";
  ALTER TABLE "_articles_v_locales" DROP COLUMN "version_address";
  CREATE INDEX "_articles_v_version_version_address_idx" ON "_articles_v" USING btree ("version_address");`)
}
