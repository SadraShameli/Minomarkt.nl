import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."link_kind" ADD VALUE 'review_grill' BEFORE 'own_address';
  ALTER TYPE "public"."link_kind" ADD VALUE 'review_shop' BEFORE 'own_address';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_accordion" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "questions_button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "reviews_button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_company_details" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "details_button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "questions_button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_home" ALTER COLUMN "catering_button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_image_grid_items" ALTER COLUMN "link_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_latest_articles" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_product_selection" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_slider_quote" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_split_content" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "pages_blocks_split_icon_parts" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_accordion" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "questions_button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "reviews_button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_company_details" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "details_button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "questions_button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_home" ALTER COLUMN "catering_button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ALTER COLUMN "link_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_latest_articles" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_product_selection" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_slider_quote" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_split_content" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ALTER COLUMN "button_kind" SET DATA TYPE text;
  ALTER TABLE "logos" ALTER COLUMN "link_kind" SET DATA TYPE text;
  ALTER TABLE "_logos_v" ALTER COLUMN "version_link_kind" SET DATA TYPE text;
  ALTER TABLE "menus_items_children" ALTER COLUMN "kind" SET DATA TYPE text;
  ALTER TABLE "menus_items" ALTER COLUMN "kind" SET DATA TYPE text;
  ALTER TABLE "_menus_v_version_items_children" ALTER COLUMN "kind" SET DATA TYPE text;
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."link_kind";
  CREATE TYPE "public"."link_kind" AS ENUM('page', 'article', 'dish', 'category', 'package', 'file', 'own_address');
  ALTER TABLE "pages_blocks_accordion" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_catering_occasions_parts" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "questions_button_kind" SET DATA TYPE "public"."link_kind" USING "questions_button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_catering" ALTER COLUMN "reviews_button_kind" SET DATA TYPE "public"."link_kind" USING "reviews_button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_company_details" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "details_button_kind" SET DATA TYPE "public"."link_kind" USING "details_button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_contact" ALTER COLUMN "questions_button_kind" SET DATA TYPE "public"."link_kind" USING "questions_button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_home" ALTER COLUMN "catering_button_kind" SET DATA TYPE "public"."link_kind" USING "catering_button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_image_grid_items" ALTER COLUMN "link_kind" SET DATA TYPE "public"."link_kind" USING "link_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_latest_articles" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_product_selection" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_shop_hero_buttons" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_slider_quote" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_split_content" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "pages_blocks_split_icon_parts" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_accordion" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "questions_button_kind" SET DATA TYPE "public"."link_kind" USING "questions_button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_catering" ALTER COLUMN "reviews_button_kind" SET DATA TYPE "public"."link_kind" USING "reviews_button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_company_details" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "details_button_kind" SET DATA TYPE "public"."link_kind" USING "details_button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_contact" ALTER COLUMN "questions_button_kind" SET DATA TYPE "public"."link_kind" USING "questions_button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_home" ALTER COLUMN "catering_button_kind" SET DATA TYPE "public"."link_kind" USING "catering_button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_image_grid_items" ALTER COLUMN "link_kind" SET DATA TYPE "public"."link_kind" USING "link_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_latest_articles" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_product_selection" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_slider_quote" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_split_content" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ALTER COLUMN "button_kind" SET DATA TYPE "public"."link_kind" USING "button_kind"::"public"."link_kind";
  ALTER TABLE "logos" ALTER COLUMN "link_kind" SET DATA TYPE "public"."link_kind" USING "link_kind"::"public"."link_kind";
  ALTER TABLE "_logos_v" ALTER COLUMN "version_link_kind" SET DATA TYPE "public"."link_kind" USING "version_link_kind"::"public"."link_kind";
  ALTER TABLE "menus_items_children" ALTER COLUMN "kind" SET DATA TYPE "public"."link_kind" USING "kind"::"public"."link_kind";
  ALTER TABLE "menus_items" ALTER COLUMN "kind" SET DATA TYPE "public"."link_kind" USING "kind"::"public"."link_kind";
  ALTER TABLE "_menus_v_version_items_children" ALTER COLUMN "kind" SET DATA TYPE "public"."link_kind" USING "kind"::"public"."link_kind";
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "kind" SET DATA TYPE "public"."link_kind" USING "kind"::"public"."link_kind";`)
}
