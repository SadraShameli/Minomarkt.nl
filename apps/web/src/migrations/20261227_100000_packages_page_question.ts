import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "packages_page" ADD COLUMN "question" varchar DEFAULT 'Waar heb je trek in?';
  ALTER TABLE "_packages_page_v" ADD COLUMN "version_question" varchar DEFAULT 'Waar heb je trek in?';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "packages_page" DROP COLUMN "question";
  ALTER TABLE "_packages_page_v" DROP COLUMN "version_question";`)
}
