import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."part_drawing" ADD VALUE 'clock';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_split_icon_parts" ALTER COLUMN "drawing" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ALTER COLUMN "drawing" SET DATA TYPE text;
  DROP TYPE "public"."part_drawing";
  CREATE TYPE "public"."part_drawing" AS ENUM('grill', 'butcher', 'groceries', 'parcel', 'birthday', 'gathering', 'dinner', 'bag', 'wheat', 'cloche');
  ALTER TABLE "pages_blocks_split_icon_parts" ALTER COLUMN "drawing" SET DATA TYPE "public"."part_drawing" USING "drawing"::"public"."part_drawing";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ALTER COLUMN "drawing" SET DATA TYPE "public"."part_drawing" USING "drawing"::"public"."part_drawing";`)
}
