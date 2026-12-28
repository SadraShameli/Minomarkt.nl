import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."link_kind" ADD VALUE 'file' BEFORE 'own_address';
  ALTER TABLE "pages_blocks_accordion" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "questions_button_file_id" integer;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "reviews_button_file_id" integer;
  ALTER TABLE "pages_blocks_company_details" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "details_button_file_id" integer;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "questions_button_file_id" integer;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "catering_button_file_id" integer;
  ALTER TABLE "pages_blocks_image_grid_items" ADD COLUMN "link_file_id" integer;
  ALTER TABLE "pages_blocks_latest_articles" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_product_selection" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_slider_quote" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_split_content" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_accordion" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "questions_button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "reviews_button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_company_details" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "details_button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "questions_button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "catering_button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD COLUMN "link_file_id" integer;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_split_content" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD COLUMN "button_file_id" integer;
  ALTER TABLE "logos" ADD COLUMN "link_file_id" integer;
  ALTER TABLE "_logos_v" ADD COLUMN "version_link_file_id" integer;
  ALTER TABLE "menus_items_children" ADD COLUMN "file_id" integer;
  ALTER TABLE "menus_items" ADD COLUMN "file_id" integer;
  ALTER TABLE "_menus_v_version_items_children" ADD COLUMN "file_id" integer;
  ALTER TABLE "_menus_v_version_items" ADD COLUMN "file_id" integer;
  ALTER TABLE "pages_blocks_accordion" ADD CONSTRAINT "pages_blocks_accordion_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD CONSTRAINT "pages_blocks_catering_occasions_parts_button_file_i_6e02ae7d_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_questions_button_file_id_media_id_fk" FOREIGN KEY ("questions_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_reviews_button_file_id_media_id_fk" FOREIGN KEY ("reviews_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_company_details" ADD CONSTRAINT "pages_blocks_company_details_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_details_button_file_id_media_id_fk" FOREIGN KEY ("details_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_questions_button_file_id_media_id_fk" FOREIGN KEY ("questions_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_catering_button_file_id_media_id_fk" FOREIGN KEY ("catering_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items" ADD CONSTRAINT "pages_blocks_image_grid_items_link_file_id_media_id_fk" FOREIGN KEY ("link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_latest_articles" ADD CONSTRAINT "pages_blocks_latest_articles_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_selection" ADD CONSTRAINT "pages_blocks_product_selection_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD CONSTRAINT "pages_blocks_shop_hero_buttons_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_slider_quote" ADD CONSTRAINT "pages_blocks_slider_quote_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content" ADD CONSTRAINT "pages_blocks_split_content_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD CONSTRAINT "pages_blocks_split_icon_parts_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion" ADD CONSTRAINT "_pages_v_blocks_accordion_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD CONSTRAINT "_pages_v_blocks_catering_occasions_parts_button_fil_c9716d29_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_questions_button_file_id_media_id_fk" FOREIGN KEY ("questions_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_reviews_button_file_id_media_id_fk" FOREIGN KEY ("reviews_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_company_details" ADD CONSTRAINT "_pages_v_blocks_company_details_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_details_button_file_id_media_id_fk" FOREIGN KEY ("details_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_questions_button_file_id_media_id_fk" FOREIGN KEY ("questions_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_catering_button_file_id_media_id_fk" FOREIGN KEY ("catering_button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_link_file_id_media_id_fk" FOREIGN KEY ("link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD CONSTRAINT "_pages_v_blocks_latest_articles_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD CONSTRAINT "_pages_v_blocks_product_selection_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD CONSTRAINT "_pages_v_blocks_shop_hero_buttons_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD CONSTRAINT "_pages_v_blocks_slider_quote_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content" ADD CONSTRAINT "_pages_v_blocks_split_content_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_button_file_id_media_id_fk" FOREIGN KEY ("button_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logos" ADD CONSTRAINT "logos_link_file_id_media_id_fk" FOREIGN KEY ("link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_logos_v" ADD CONSTRAINT "_logos_v_version_link_file_id_media_id_fk" FOREIGN KEY ("version_link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items_children" ADD CONSTRAINT "menus_items_children_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items" ADD CONSTRAINT "menus_items_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children" ADD CONSTRAINT "_menus_v_version_items_children_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items" ADD CONSTRAINT "_menus_v_version_items_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_accordion_button_button_file_idx" ON "pages_blocks_accordion" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_catering_occasions_parts_button_button_file_idx" ON "pages_blocks_catering_occasions_parts" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_catering_button_button_file_idx" ON "pages_blocks_catering" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_catering_questions_button_questions_butto_2_idx" ON "pages_blocks_catering" USING btree ("questions_button_file_id");
  CREATE INDEX "pages_blocks_catering_reviews_button_reviews_button_file_idx" ON "pages_blocks_catering" USING btree ("reviews_button_file_id");
  CREATE INDEX "pages_blocks_company_details_button_button_file_idx" ON "pages_blocks_company_details" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_contact_button_button_file_idx" ON "pages_blocks_contact" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_contact_details_button_details_button_file_idx" ON "pages_blocks_contact" USING btree ("details_button_file_id");
  CREATE INDEX "pages_blocks_contact_questions_button_questions_button_f_idx" ON "pages_blocks_contact" USING btree ("questions_button_file_id");
  CREATE INDEX "pages_blocks_home_catering_button_catering_button_file_idx" ON "pages_blocks_home" USING btree ("catering_button_file_id");
  CREATE INDEX "pages_blocks_image_grid_items_link_link_file_idx" ON "pages_blocks_image_grid_items" USING btree ("link_file_id");
  CREATE INDEX "pages_blocks_latest_articles_button_button_file_idx" ON "pages_blocks_latest_articles" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_product_selection_button_button_file_idx" ON "pages_blocks_product_selection" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_shop_hero_buttons_button_button_file_idx" ON "pages_blocks_shop_hero_buttons" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_slider_quote_button_button_file_idx" ON "pages_blocks_slider_quote" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_split_content_button_button_file_idx" ON "pages_blocks_split_content" USING btree ("button_file_id");
  CREATE INDEX "pages_blocks_split_icon_parts_button_button_file_idx" ON "pages_blocks_split_icon_parts" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_accordion_button_button_file_idx" ON "_pages_v_blocks_accordion" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_button_button_f_idx" ON "_pages_v_blocks_catering_occasions_parts" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_catering_button_button_file_idx" ON "_pages_v_blocks_catering" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_button_questions_bu_2_idx" ON "_pages_v_blocks_catering" USING btree ("questions_button_file_id");
  CREATE INDEX "_pages_v_blocks_catering_reviews_button_reviews_button_f_idx" ON "_pages_v_blocks_catering" USING btree ("reviews_button_file_id");
  CREATE INDEX "_pages_v_blocks_company_details_button_button_file_idx" ON "_pages_v_blocks_company_details" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_contact_button_button_file_idx" ON "_pages_v_blocks_contact" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_contact_details_button_details_button_fi_idx" ON "_pages_v_blocks_contact" USING btree ("details_button_file_id");
  CREATE INDEX "_pages_v_blocks_contact_questions_button_questions_but_2_idx" ON "_pages_v_blocks_contact" USING btree ("questions_button_file_id");
  CREATE INDEX "_pages_v_blocks_home_catering_button_catering_button_fil_idx" ON "_pages_v_blocks_home" USING btree ("catering_button_file_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_link_link_file_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("link_file_id");
  CREATE INDEX "_pages_v_blocks_latest_articles_button_button_file_idx" ON "_pages_v_blocks_latest_articles" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_product_selection_button_button_file_idx" ON "_pages_v_blocks_product_selection" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_button_button_file_idx" ON "_pages_v_blocks_shop_hero_buttons" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_slider_quote_button_button_file_idx" ON "_pages_v_blocks_slider_quote" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_split_content_button_button_file_idx" ON "_pages_v_blocks_split_content" USING btree ("button_file_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_button_button_file_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("button_file_id");
  CREATE INDEX "logos_link_link_file_idx" ON "logos" USING btree ("link_file_id");
  CREATE INDEX "_logos_v_version_link_version_link_file_idx" ON "_logos_v" USING btree ("version_link_file_id");
  CREATE INDEX "menus_items_children_file_idx" ON "menus_items_children" USING btree ("file_id");
  CREATE INDEX "menus_items_file_idx" ON "menus_items" USING btree ("file_id");
  CREATE INDEX "_menus_v_version_items_children_file_idx" ON "_menus_v_version_items_children" USING btree ("file_id");
  CREATE INDEX "_menus_v_version_items_file_idx" ON "_menus_v_version_items" USING btree ("file_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_accordion" DROP CONSTRAINT "pages_blocks_accordion_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_catering_occasions_parts" DROP CONSTRAINT "pages_blocks_catering_occasions_parts_button_file_i_6e02ae7d_fk";
  
  ALTER TABLE "pages_blocks_catering" DROP CONSTRAINT "pages_blocks_catering_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_catering" DROP CONSTRAINT "pages_blocks_catering_questions_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_catering" DROP CONSTRAINT "pages_blocks_catering_reviews_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_company_details" DROP CONSTRAINT "pages_blocks_company_details_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_contact" DROP CONSTRAINT "pages_blocks_contact_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_contact" DROP CONSTRAINT "pages_blocks_contact_details_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_contact" DROP CONSTRAINT "pages_blocks_contact_questions_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_home" DROP CONSTRAINT "pages_blocks_home_catering_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_image_grid_items" DROP CONSTRAINT "pages_blocks_image_grid_items_link_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_latest_articles" DROP CONSTRAINT "pages_blocks_latest_articles_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_product_selection" DROP CONSTRAINT "pages_blocks_product_selection_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_shop_hero_buttons" DROP CONSTRAINT "pages_blocks_shop_hero_buttons_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_slider_quote" DROP CONSTRAINT "pages_blocks_slider_quote_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_split_content" DROP CONSTRAINT "pages_blocks_split_content_button_file_id_media_id_fk";
  
  ALTER TABLE "pages_blocks_split_icon_parts" DROP CONSTRAINT "pages_blocks_split_icon_parts_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_accordion" DROP CONSTRAINT "_pages_v_blocks_accordion_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" DROP CONSTRAINT "_pages_v_blocks_catering_occasions_parts_button_fil_c9716d29_fk";
  
  ALTER TABLE "_pages_v_blocks_catering" DROP CONSTRAINT "_pages_v_blocks_catering_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_catering" DROP CONSTRAINT "_pages_v_blocks_catering_questions_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_catering" DROP CONSTRAINT "_pages_v_blocks_catering_reviews_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_company_details" DROP CONSTRAINT "_pages_v_blocks_company_details_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_contact" DROP CONSTRAINT "_pages_v_blocks_contact_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_contact" DROP CONSTRAINT "_pages_v_blocks_contact_details_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_contact" DROP CONSTRAINT "_pages_v_blocks_contact_questions_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_home" DROP CONSTRAINT "_pages_v_blocks_home_catering_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_image_grid_items" DROP CONSTRAINT "_pages_v_blocks_image_grid_items_link_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_latest_articles" DROP CONSTRAINT "_pages_v_blocks_latest_articles_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_product_selection" DROP CONSTRAINT "_pages_v_blocks_product_selection_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" DROP CONSTRAINT "_pages_v_blocks_shop_hero_buttons_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_slider_quote" DROP CONSTRAINT "_pages_v_blocks_slider_quote_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_split_content" DROP CONSTRAINT "_pages_v_blocks_split_content_button_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_split_icon_parts" DROP CONSTRAINT "_pages_v_blocks_split_icon_parts_button_file_id_media_id_fk";
  
  ALTER TABLE "logos" DROP CONSTRAINT "logos_link_file_id_media_id_fk";
  
  ALTER TABLE "_logos_v" DROP CONSTRAINT "_logos_v_version_link_file_id_media_id_fk";
  
  ALTER TABLE "menus_items_children" DROP CONSTRAINT "menus_items_children_file_id_media_id_fk";
  
  ALTER TABLE "menus_items" DROP CONSTRAINT "menus_items_file_id_media_id_fk";
  
  ALTER TABLE "_menus_v_version_items_children" DROP CONSTRAINT "_menus_v_version_items_children_file_id_media_id_fk";
  
  ALTER TABLE "_menus_v_version_items" DROP CONSTRAINT "_menus_v_version_items_file_id_media_id_fk";
  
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
  CREATE TYPE "public"."link_kind" AS ENUM('page', 'article', 'dish', 'category', 'package', 'own_address');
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
  ALTER TABLE "_menus_v_version_items" ALTER COLUMN "kind" SET DATA TYPE "public"."link_kind" USING "kind"::"public"."link_kind";
  DROP INDEX "pages_blocks_accordion_button_button_file_idx";
  DROP INDEX "pages_blocks_catering_occasions_parts_button_button_file_idx";
  DROP INDEX "pages_blocks_catering_button_button_file_idx";
  DROP INDEX "pages_blocks_catering_questions_button_questions_butto_2_idx";
  DROP INDEX "pages_blocks_catering_reviews_button_reviews_button_file_idx";
  DROP INDEX "pages_blocks_company_details_button_button_file_idx";
  DROP INDEX "pages_blocks_contact_button_button_file_idx";
  DROP INDEX "pages_blocks_contact_details_button_details_button_file_idx";
  DROP INDEX "pages_blocks_contact_questions_button_questions_button_f_idx";
  DROP INDEX "pages_blocks_home_catering_button_catering_button_file_idx";
  DROP INDEX "pages_blocks_image_grid_items_link_link_file_idx";
  DROP INDEX "pages_blocks_latest_articles_button_button_file_idx";
  DROP INDEX "pages_blocks_product_selection_button_button_file_idx";
  DROP INDEX "pages_blocks_shop_hero_buttons_button_button_file_idx";
  DROP INDEX "pages_blocks_slider_quote_button_button_file_idx";
  DROP INDEX "pages_blocks_split_content_button_button_file_idx";
  DROP INDEX "pages_blocks_split_icon_parts_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_accordion_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_catering_occasions_parts_button_button_f_idx";
  DROP INDEX "_pages_v_blocks_catering_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_catering_questions_button_questions_bu_2_idx";
  DROP INDEX "_pages_v_blocks_catering_reviews_button_reviews_button_f_idx";
  DROP INDEX "_pages_v_blocks_company_details_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_contact_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_contact_details_button_details_button_fi_idx";
  DROP INDEX "_pages_v_blocks_contact_questions_button_questions_but_2_idx";
  DROP INDEX "_pages_v_blocks_home_catering_button_catering_button_fil_idx";
  DROP INDEX "_pages_v_blocks_image_grid_items_link_link_file_idx";
  DROP INDEX "_pages_v_blocks_latest_articles_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_product_selection_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_shop_hero_buttons_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_slider_quote_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_split_content_button_button_file_idx";
  DROP INDEX "_pages_v_blocks_split_icon_parts_button_button_file_idx";
  DROP INDEX "logos_link_link_file_idx";
  DROP INDEX "_logos_v_version_link_version_link_file_idx";
  DROP INDEX "menus_items_children_file_idx";
  DROP INDEX "menus_items_file_idx";
  DROP INDEX "_menus_v_version_items_children_file_idx";
  DROP INDEX "_menus_v_version_items_file_idx";
  ALTER TABLE "pages_blocks_accordion" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_catering_occasions_parts" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "questions_button_file_id";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "reviews_button_file_id";
  ALTER TABLE "pages_blocks_company_details" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "details_button_file_id";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "questions_button_file_id";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "catering_button_file_id";
  ALTER TABLE "pages_blocks_image_grid_items" DROP COLUMN "link_file_id";
  ALTER TABLE "pages_blocks_latest_articles" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_product_selection" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_shop_hero_buttons" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_slider_quote" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_split_content" DROP COLUMN "button_file_id";
  ALTER TABLE "pages_blocks_split_icon_parts" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_accordion" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "questions_button_file_id";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "reviews_button_file_id";
  ALTER TABLE "_pages_v_blocks_company_details" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "details_button_file_id";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "questions_button_file_id";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "catering_button_file_id";
  ALTER TABLE "_pages_v_blocks_image_grid_items" DROP COLUMN "link_file_id";
  ALTER TABLE "_pages_v_blocks_latest_articles" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_product_selection" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_slider_quote" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_split_content" DROP COLUMN "button_file_id";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" DROP COLUMN "button_file_id";
  ALTER TABLE "logos" DROP COLUMN "link_file_id";
  ALTER TABLE "_logos_v" DROP COLUMN "version_link_file_id";
  ALTER TABLE "menus_items_children" DROP COLUMN "file_id";
  ALTER TABLE "menus_items" DROP COLUMN "file_id";
  ALTER TABLE "_menus_v_version_items_children" DROP COLUMN "file_id";
  ALTER TABLE "_menus_v_version_items" DROP COLUMN "file_id";`)
}
