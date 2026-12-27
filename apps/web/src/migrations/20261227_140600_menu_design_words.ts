import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "menu_designs_locales" (
  	"name" varchar,
  	"creme_creme_special_title" varchar,
  	"creme_creme_special_eyebrow" varchar,
  	"creme_creme_special_panel_intro" varchar,
  	"creme_creme_classic_title" varchar,
  	"creme_creme_classic_eyebrow" varchar,
  	"creme_creme_trio_one_title" varchar,
  	"creme_creme_trio_one_eyebrow" varchar,
  	"creme_creme_trio_two_title" varchar,
  	"creme_creme_trio_two_eyebrow" varchar,
  	"creme_creme_trio_three_title" varchar,
  	"creme_creme_trio_three_eyebrow" varchar,
  	"creme_creme_grill_title" varchar,
  	"creme_creme_grill_eyebrow" varchar,
  	"creme_creme_grill_left_intro" varchar,
  	"creme_creme_grill_panel_title" varchar,
  	"creme_creme_grill_right_intro" varchar,
  	"creme_creme_grill_box_title" varchar,
  	"creme_creme_grill_box_note" varchar,
  	"creme_creme_snacks_title" varchar,
  	"creme_creme_snacks_eyebrow" varchar,
  	"creme_creme_snacks_left_intro" varchar,
  	"creme_creme_snacks_box_title" varchar,
  	"creme_creme_snacks_middle_intro" varchar,
  	"creme_creme_snacks_right_intro" varchar,
  	"creme_creme_extra_eyebrow" varchar,
  	"trifold_trifold_flap_eyebrow" varchar,
  	"trifold_trifold_flap_title" varchar,
  	"trifold_trifold_order_title" varchar,
  	"trifold_trifold_address_note" varchar,
  	"trifold_trifold_qr_label" varchar,
  	"trifold_trifold_qr_title" varchar,
  	"trifold_trifold_qr_rating" varchar,
  	"trifold_trifold_qr_note" varchar,
  	"trifold_trifold_cover_title" varchar,
  	"trifold_trifold_cover_accent" varchar,
  	"trifold_trifold_cover_intro" varchar,
  	"trifold_trifold_cover_tagline" varchar,
  	"trifold_trifold_left_eyebrow" varchar,
  	"trifold_trifold_left_title" varchar,
  	"trifold_trifold_left_note" varchar,
  	"trifold_trifold_middle_eyebrow" varchar,
  	"trifold_trifold_middle_title" varchar,
  	"trifold_trifold_middle_panel_title" varchar,
  	"trifold_trifold_right_eyebrow" varchar,
  	"trifold_trifold_right_title" varchar,
  	"trifold_trifold_right_box_title" varchar,
  	"table_table_grill_title" varchar,
  	"table_table_grill_accent" varchar,
  	"table_table_grill_aside" varchar,
  	"table_table_kapsalon_eyebrow" varchar,
  	"table_table_kapsalon_title" varchar,
  	"table_table_kapsalon_box_title" varchar,
  	"grillmenu_grillmenu_front_eyebrow" varchar,
  	"grillmenu_grillmenu_front_title" varchar,
  	"grillmenu_grillmenu_front_intro" varchar,
  	"grillmenu_grillmenu_tagline" varchar,
  	"menucard_menucard_cover_title" varchar,
  	"menucard_menucard_cover_intro" varchar,
  	"menucard_menucard_cover_services" varchar,
  	"menucard_menucard_pizza_title" varchar,
  	"menucard_menucard_grill_title" varchar,
  	"menucard_menucard_halal_title" varchar,
  	"menucard_menucard_halal_note" varchar,
  	"menucard_menucard_promise_title" varchar,
  	"menucard_menucard_promise_note" varchar,
  	"menucard_menucard_order_title" varchar,
  	"menucard_menucard_pickup_note" varchar,
  	"menucard_menucard_delivery_note" varchar,
  	"menucard_menucard_address_note" varchar,
  	"menucard_menucard_catering_title" varchar,
  	"menucard_menucard_catering_text" varchar,
  	"menucard_menucard_extra_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_menu_designs_v_locales" (
  	"version_name" varchar,
  	"version_creme_creme_special_title" varchar,
  	"version_creme_creme_special_eyebrow" varchar,
  	"version_creme_creme_special_panel_intro" varchar,
  	"version_creme_creme_classic_title" varchar,
  	"version_creme_creme_classic_eyebrow" varchar,
  	"version_creme_creme_trio_one_title" varchar,
  	"version_creme_creme_trio_one_eyebrow" varchar,
  	"version_creme_creme_trio_two_title" varchar,
  	"version_creme_creme_trio_two_eyebrow" varchar,
  	"version_creme_creme_trio_three_title" varchar,
  	"version_creme_creme_trio_three_eyebrow" varchar,
  	"version_creme_creme_grill_title" varchar,
  	"version_creme_creme_grill_eyebrow" varchar,
  	"version_creme_creme_grill_left_intro" varchar,
  	"version_creme_creme_grill_panel_title" varchar,
  	"version_creme_creme_grill_right_intro" varchar,
  	"version_creme_creme_grill_box_title" varchar,
  	"version_creme_creme_grill_box_note" varchar,
  	"version_creme_creme_snacks_title" varchar,
  	"version_creme_creme_snacks_eyebrow" varchar,
  	"version_creme_creme_snacks_left_intro" varchar,
  	"version_creme_creme_snacks_box_title" varchar,
  	"version_creme_creme_snacks_middle_intro" varchar,
  	"version_creme_creme_snacks_right_intro" varchar,
  	"version_creme_creme_extra_eyebrow" varchar,
  	"version_trifold_trifold_flap_eyebrow" varchar,
  	"version_trifold_trifold_flap_title" varchar,
  	"version_trifold_trifold_order_title" varchar,
  	"version_trifold_trifold_address_note" varchar,
  	"version_trifold_trifold_qr_label" varchar,
  	"version_trifold_trifold_qr_title" varchar,
  	"version_trifold_trifold_qr_rating" varchar,
  	"version_trifold_trifold_qr_note" varchar,
  	"version_trifold_trifold_cover_title" varchar,
  	"version_trifold_trifold_cover_accent" varchar,
  	"version_trifold_trifold_cover_intro" varchar,
  	"version_trifold_trifold_cover_tagline" varchar,
  	"version_trifold_trifold_left_eyebrow" varchar,
  	"version_trifold_trifold_left_title" varchar,
  	"version_trifold_trifold_left_note" varchar,
  	"version_trifold_trifold_middle_eyebrow" varchar,
  	"version_trifold_trifold_middle_title" varchar,
  	"version_trifold_trifold_middle_panel_title" varchar,
  	"version_trifold_trifold_right_eyebrow" varchar,
  	"version_trifold_trifold_right_title" varchar,
  	"version_trifold_trifold_right_box_title" varchar,
  	"version_table_table_grill_title" varchar,
  	"version_table_table_grill_accent" varchar,
  	"version_table_table_grill_aside" varchar,
  	"version_table_table_kapsalon_eyebrow" varchar,
  	"version_table_table_kapsalon_title" varchar,
  	"version_table_table_kapsalon_box_title" varchar,
  	"version_grillmenu_grillmenu_front_eyebrow" varchar,
  	"version_grillmenu_grillmenu_front_title" varchar,
  	"version_grillmenu_grillmenu_front_intro" varchar,
  	"version_grillmenu_grillmenu_tagline" varchar,
  	"version_menucard_menucard_cover_title" varchar,
  	"version_menucard_menucard_cover_intro" varchar,
  	"version_menucard_menucard_cover_services" varchar,
  	"version_menucard_menucard_pizza_title" varchar,
  	"version_menucard_menucard_grill_title" varchar,
  	"version_menucard_menucard_halal_title" varchar,
  	"version_menucard_menucard_halal_note" varchar,
  	"version_menucard_menucard_promise_title" varchar,
  	"version_menucard_menucard_promise_note" varchar,
  	"version_menucard_menucard_order_title" varchar,
  	"version_menucard_menucard_pickup_note" varchar,
  	"version_menucard_menucard_delivery_note" varchar,
  	"version_menucard_menucard_address_note" varchar,
  	"version_menucard_menucard_catering_title" varchar,
  	"version_menucard_menucard_catering_text" varchar,
  	"version_menucard_menucard_extra_note" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "menu_designs_locales" ADD CONSTRAINT "menu_designs_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menu_designs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menu_designs_v_locales" ADD CONSTRAINT "_menu_designs_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_menu_designs_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "menu_designs_locales_locale_parent_id_unique" ON "menu_designs_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "menu_designs_locales_parent_id_idx" ON "menu_designs_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_menu_designs_v_locales_locale_parent_id_unique" ON "_menu_designs_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_menu_designs_v_locales_parent_id_idx" ON "_menu_designs_v_locales" USING btree ("_parent_id");
  INSERT INTO "menu_designs_locales" ("name", "creme_creme_special_title", "creme_creme_special_eyebrow", "creme_creme_special_panel_intro", "creme_creme_classic_title", "creme_creme_classic_eyebrow", "creme_creme_trio_one_title", "creme_creme_trio_one_eyebrow", "creme_creme_trio_two_title", "creme_creme_trio_two_eyebrow", "creme_creme_trio_three_title", "creme_creme_trio_three_eyebrow", "creme_creme_grill_title", "creme_creme_grill_eyebrow", "creme_creme_grill_left_intro", "creme_creme_grill_panel_title", "creme_creme_grill_right_intro", "creme_creme_grill_box_title", "creme_creme_grill_box_note", "creme_creme_snacks_title", "creme_creme_snacks_eyebrow", "creme_creme_snacks_left_intro", "creme_creme_snacks_box_title", "creme_creme_snacks_middle_intro", "creme_creme_snacks_right_intro", "creme_creme_extra_eyebrow", "trifold_trifold_flap_eyebrow", "trifold_trifold_flap_title", "trifold_trifold_order_title", "trifold_trifold_address_note", "trifold_trifold_qr_label", "trifold_trifold_qr_title", "trifold_trifold_qr_rating", "trifold_trifold_qr_note", "trifold_trifold_cover_title", "trifold_trifold_cover_accent", "trifold_trifold_cover_intro", "trifold_trifold_cover_tagline", "trifold_trifold_left_eyebrow", "trifold_trifold_left_title", "trifold_trifold_left_note", "trifold_trifold_middle_eyebrow", "trifold_trifold_middle_title", "trifold_trifold_middle_panel_title", "trifold_trifold_right_eyebrow", "trifold_trifold_right_title", "trifold_trifold_right_box_title", "table_table_grill_title", "table_table_grill_accent", "table_table_grill_aside", "table_table_kapsalon_eyebrow", "table_table_kapsalon_title", "table_table_kapsalon_box_title", "grillmenu_grillmenu_front_eyebrow", "grillmenu_grillmenu_front_title", "grillmenu_grillmenu_front_intro", "grillmenu_grillmenu_tagline", "menucard_menucard_cover_title", "menucard_menucard_cover_intro", "menucard_menucard_cover_services", "menucard_menucard_pizza_title", "menucard_menucard_grill_title", "menucard_menucard_halal_title", "menucard_menucard_halal_note", "menucard_menucard_promise_title", "menucard_menucard_promise_note", "menucard_menucard_order_title", "menucard_menucard_pickup_note", "menucard_menucard_delivery_note", "menucard_menucard_address_note", "menucard_menucard_catering_title", "menucard_menucard_catering_text", "menucard_menucard_extra_note", "_locale", "_parent_id") SELECT "name", "creme_creme_special_title", "creme_creme_special_eyebrow", "creme_creme_special_panel_intro", "creme_creme_classic_title", "creme_creme_classic_eyebrow", "creme_creme_trio_one_title", "creme_creme_trio_one_eyebrow", "creme_creme_trio_two_title", "creme_creme_trio_two_eyebrow", "creme_creme_trio_three_title", "creme_creme_trio_three_eyebrow", "creme_creme_grill_title", "creme_creme_grill_eyebrow", "creme_creme_grill_left_intro", "creme_creme_grill_panel_title", "creme_creme_grill_right_intro", "creme_creme_grill_box_title", "creme_creme_grill_box_note", "creme_creme_snacks_title", "creme_creme_snacks_eyebrow", "creme_creme_snacks_left_intro", "creme_creme_snacks_box_title", "creme_creme_snacks_middle_intro", "creme_creme_snacks_right_intro", "creme_creme_extra_eyebrow", "trifold_trifold_flap_eyebrow", "trifold_trifold_flap_title", "trifold_trifold_order_title", "trifold_trifold_address_note", "trifold_trifold_qr_label", "trifold_trifold_qr_title", "trifold_trifold_qr_rating", "trifold_trifold_qr_note", "trifold_trifold_cover_title", "trifold_trifold_cover_accent", "trifold_trifold_cover_intro", "trifold_trifold_cover_tagline", "trifold_trifold_left_eyebrow", "trifold_trifold_left_title", "trifold_trifold_left_note", "trifold_trifold_middle_eyebrow", "trifold_trifold_middle_title", "trifold_trifold_middle_panel_title", "trifold_trifold_right_eyebrow", "trifold_trifold_right_title", "trifold_trifold_right_box_title", "table_table_grill_title", "table_table_grill_accent", "table_table_grill_aside", "table_table_kapsalon_eyebrow", "table_table_kapsalon_title", "table_table_kapsalon_box_title", "grillmenu_grillmenu_front_eyebrow", "grillmenu_grillmenu_front_title", "grillmenu_grillmenu_front_intro", "grillmenu_grillmenu_tagline", "menucard_menucard_cover_title", "menucard_menucard_cover_intro", "menucard_menucard_cover_services", "menucard_menucard_pizza_title", "menucard_menucard_grill_title", "menucard_menucard_halal_title", "menucard_menucard_halal_note", "menucard_menucard_promise_title", "menucard_menucard_promise_note", "menucard_menucard_order_title", "menucard_menucard_pickup_note", "menucard_menucard_delivery_note", "menucard_menucard_address_note", "menucard_menucard_catering_title", "menucard_menucard_catering_text", "menucard_menucard_extra_note", 'nl'::"_locales", "id" FROM "menu_designs";
  INSERT INTO "_menu_designs_v_locales" ("version_name", "version_creme_creme_special_title", "version_creme_creme_special_eyebrow", "version_creme_creme_special_panel_intro", "version_creme_creme_classic_title", "version_creme_creme_classic_eyebrow", "version_creme_creme_trio_one_title", "version_creme_creme_trio_one_eyebrow", "version_creme_creme_trio_two_title", "version_creme_creme_trio_two_eyebrow", "version_creme_creme_trio_three_title", "version_creme_creme_trio_three_eyebrow", "version_creme_creme_grill_title", "version_creme_creme_grill_eyebrow", "version_creme_creme_grill_left_intro", "version_creme_creme_grill_panel_title", "version_creme_creme_grill_right_intro", "version_creme_creme_grill_box_title", "version_creme_creme_grill_box_note", "version_creme_creme_snacks_title", "version_creme_creme_snacks_eyebrow", "version_creme_creme_snacks_left_intro", "version_creme_creme_snacks_box_title", "version_creme_creme_snacks_middle_intro", "version_creme_creme_snacks_right_intro", "version_creme_creme_extra_eyebrow", "version_trifold_trifold_flap_eyebrow", "version_trifold_trifold_flap_title", "version_trifold_trifold_order_title", "version_trifold_trifold_address_note", "version_trifold_trifold_qr_label", "version_trifold_trifold_qr_title", "version_trifold_trifold_qr_rating", "version_trifold_trifold_qr_note", "version_trifold_trifold_cover_title", "version_trifold_trifold_cover_accent", "version_trifold_trifold_cover_intro", "version_trifold_trifold_cover_tagline", "version_trifold_trifold_left_eyebrow", "version_trifold_trifold_left_title", "version_trifold_trifold_left_note", "version_trifold_trifold_middle_eyebrow", "version_trifold_trifold_middle_title", "version_trifold_trifold_middle_panel_title", "version_trifold_trifold_right_eyebrow", "version_trifold_trifold_right_title", "version_trifold_trifold_right_box_title", "version_table_table_grill_title", "version_table_table_grill_accent", "version_table_table_grill_aside", "version_table_table_kapsalon_eyebrow", "version_table_table_kapsalon_title", "version_table_table_kapsalon_box_title", "version_grillmenu_grillmenu_front_eyebrow", "version_grillmenu_grillmenu_front_title", "version_grillmenu_grillmenu_front_intro", "version_grillmenu_grillmenu_tagline", "version_menucard_menucard_cover_title", "version_menucard_menucard_cover_intro", "version_menucard_menucard_cover_services", "version_menucard_menucard_pizza_title", "version_menucard_menucard_grill_title", "version_menucard_menucard_halal_title", "version_menucard_menucard_halal_note", "version_menucard_menucard_promise_title", "version_menucard_menucard_promise_note", "version_menucard_menucard_order_title", "version_menucard_menucard_pickup_note", "version_menucard_menucard_delivery_note", "version_menucard_menucard_address_note", "version_menucard_menucard_catering_title", "version_menucard_menucard_catering_text", "version_menucard_menucard_extra_note", "_locale", "_parent_id") SELECT "version_name", "version_creme_creme_special_title", "version_creme_creme_special_eyebrow", "version_creme_creme_special_panel_intro", "version_creme_creme_classic_title", "version_creme_creme_classic_eyebrow", "version_creme_creme_trio_one_title", "version_creme_creme_trio_one_eyebrow", "version_creme_creme_trio_two_title", "version_creme_creme_trio_two_eyebrow", "version_creme_creme_trio_three_title", "version_creme_creme_trio_three_eyebrow", "version_creme_creme_grill_title", "version_creme_creme_grill_eyebrow", "version_creme_creme_grill_left_intro", "version_creme_creme_grill_panel_title", "version_creme_creme_grill_right_intro", "version_creme_creme_grill_box_title", "version_creme_creme_grill_box_note", "version_creme_creme_snacks_title", "version_creme_creme_snacks_eyebrow", "version_creme_creme_snacks_left_intro", "version_creme_creme_snacks_box_title", "version_creme_creme_snacks_middle_intro", "version_creme_creme_snacks_right_intro", "version_creme_creme_extra_eyebrow", "version_trifold_trifold_flap_eyebrow", "version_trifold_trifold_flap_title", "version_trifold_trifold_order_title", "version_trifold_trifold_address_note", "version_trifold_trifold_qr_label", "version_trifold_trifold_qr_title", "version_trifold_trifold_qr_rating", "version_trifold_trifold_qr_note", "version_trifold_trifold_cover_title", "version_trifold_trifold_cover_accent", "version_trifold_trifold_cover_intro", "version_trifold_trifold_cover_tagline", "version_trifold_trifold_left_eyebrow", "version_trifold_trifold_left_title", "version_trifold_trifold_left_note", "version_trifold_trifold_middle_eyebrow", "version_trifold_trifold_middle_title", "version_trifold_trifold_middle_panel_title", "version_trifold_trifold_right_eyebrow", "version_trifold_trifold_right_title", "version_trifold_trifold_right_box_title", "version_table_table_grill_title", "version_table_table_grill_accent", "version_table_table_grill_aside", "version_table_table_kapsalon_eyebrow", "version_table_table_kapsalon_title", "version_table_table_kapsalon_box_title", "version_grillmenu_grillmenu_front_eyebrow", "version_grillmenu_grillmenu_front_title", "version_grillmenu_grillmenu_front_intro", "version_grillmenu_grillmenu_tagline", "version_menucard_menucard_cover_title", "version_menucard_menucard_cover_intro", "version_menucard_menucard_cover_services", "version_menucard_menucard_pizza_title", "version_menucard_menucard_grill_title", "version_menucard_menucard_halal_title", "version_menucard_menucard_halal_note", "version_menucard_menucard_promise_title", "version_menucard_menucard_promise_note", "version_menucard_menucard_order_title", "version_menucard_menucard_pickup_note", "version_menucard_menucard_delivery_note", "version_menucard_menucard_address_note", "version_menucard_menucard_catering_title", "version_menucard_menucard_catering_text", "version_menucard_menucard_extra_note", 'nl'::"_locales", "id" FROM "_menu_designs_v";
  ALTER TABLE "menu_designs" DROP COLUMN "name";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_special_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_special_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_special_panel_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_classic_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_classic_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_one_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_one_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_two_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_two_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_three_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_trio_three_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_left_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_panel_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_right_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_box_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_grill_box_note";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_left_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_box_title";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_middle_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_snacks_right_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "creme_creme_extra_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_flap_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_flap_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_order_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_address_note";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_qr_label";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_qr_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_qr_rating";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_qr_note";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_cover_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_cover_accent";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_cover_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_cover_tagline";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_left_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_left_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_left_note";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_middle_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_middle_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_middle_panel_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_right_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_right_title";
  ALTER TABLE "menu_designs" DROP COLUMN "trifold_trifold_right_box_title";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_grill_title";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_grill_accent";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_grill_aside";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_kapsalon_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_kapsalon_title";
  ALTER TABLE "menu_designs" DROP COLUMN "table_table_kapsalon_box_title";
  ALTER TABLE "menu_designs" DROP COLUMN "grillmenu_grillmenu_front_eyebrow";
  ALTER TABLE "menu_designs" DROP COLUMN "grillmenu_grillmenu_front_title";
  ALTER TABLE "menu_designs" DROP COLUMN "grillmenu_grillmenu_front_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "grillmenu_grillmenu_tagline";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_cover_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_cover_intro";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_cover_services";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_pizza_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_grill_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_halal_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_halal_note";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_promise_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_promise_note";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_order_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_pickup_note";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_delivery_note";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_address_note";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_catering_title";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_catering_text";
  ALTER TABLE "menu_designs" DROP COLUMN "menucard_menucard_extra_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_name";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_special_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_special_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_special_panel_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_classic_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_classic_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_one_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_one_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_two_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_two_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_three_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_trio_three_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_left_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_panel_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_right_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_box_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_grill_box_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_left_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_box_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_middle_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_snacks_right_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_creme_creme_extra_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_flap_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_flap_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_order_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_address_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_qr_label";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_qr_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_qr_rating";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_qr_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_cover_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_cover_accent";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_cover_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_cover_tagline";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_left_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_left_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_left_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_middle_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_middle_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_middle_panel_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_right_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_right_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_trifold_trifold_right_box_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_grill_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_grill_accent";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_grill_aside";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_kapsalon_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_kapsalon_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_table_table_kapsalon_box_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_grillmenu_grillmenu_front_eyebrow";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_grillmenu_grillmenu_front_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_grillmenu_grillmenu_front_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_grillmenu_grillmenu_tagline";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_cover_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_cover_intro";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_cover_services";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_pizza_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_grill_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_halal_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_halal_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_promise_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_promise_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_order_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_pickup_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_delivery_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_address_note";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_catering_title";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_catering_text";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "version_menucard_menucard_extra_note";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "menu_designs" ADD COLUMN "name" varchar;
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_special_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_special_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_special_panel_intro" varchar DEFAULT 'Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad.';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_classic_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_classic_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_one_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_one_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_two_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_two_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_three_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_trio_three_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_eyebrow" varchar DEFAULT 'Van de grill · 100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_left_intro" varchar DEFAULT 'Met rijst of patat, salade en saus';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_panel_title" varchar DEFAULT 'Spareribs';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_right_intro" varchar DEFAULT 'Met patat, salade en saus naar keuze';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_grill_box_note" varchar DEFAULT 'Met patat en salade';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_left_intro" varchar DEFAULT 'Met salade en saus naar keuze';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_box_title" varchar DEFAULT 'Patat';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_middle_intro" varchar DEFAULT 'Dunne Turkse pizza (lahmacun)';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_snacks_right_intro" varchar DEFAULT 'Mino burger: huisgemaakte runderburger van 120 gram';
  ALTER TABLE "menu_designs" ADD COLUMN "creme_creme_extra_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_flap_eyebrow" varchar DEFAULT 'Snel en lekker';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_flap_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_order_title" varchar DEFAULT 'Zo bestel je.';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_address_note" varchar DEFAULT 'ruim gratis parkeren';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_qr_label" varchar DEFAULT 'QR · Thuisbezorgd';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_qr_title" varchar DEFAULT 'Laat bezorgen via Thuisbezorgd';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_qr_rating" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_qr_note" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_cover_title" varchar DEFAULT 'Elke dag';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_cover_accent" varchar DEFAULT 'vers.';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_cover_intro" varchar DEFAULT 'Afhalen, bezorgen en catering in Alkmaar.';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_cover_tagline" varchar DEFAULT 'Pizza · Döner · Kapsalon · Schotels · 100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_left_eyebrow" varchar DEFAULT 'Uit de oven';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_left_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_left_note" varchar DEFAULT 'Het complete menu staat op minomarkt.nl';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_middle_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_middle_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_middle_panel_title" varchar DEFAULT 'Spareribs';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_right_eyebrow" varchar DEFAULT 'Dagelijks vers';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_right_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "trifold_trifold_right_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_grill_title" varchar DEFAULT 'Van de';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_grill_accent" varchar DEFAULT 'grill.';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_grill_aside" varchar DEFAULT '100% halal vlees';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_kapsalon_eyebrow" varchar DEFAULT 'Klein of groot';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_kapsalon_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "table_table_kapsalon_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "menu_designs" ADD COLUMN "grillmenu_grillmenu_front_eyebrow" varchar DEFAULT 'Menukaart · Afhalen en bezorgen';
  ALTER TABLE "menu_designs" ADD COLUMN "grillmenu_grillmenu_front_title" varchar DEFAULT '';
  ALTER TABLE "menu_designs" ADD COLUMN "grillmenu_grillmenu_front_intro" varchar DEFAULT 'Elke dag vers bereid met 100% halal vlees en kip.';
  ALTER TABLE "menu_designs" ADD COLUMN "grillmenu_grillmenu_tagline" varchar DEFAULT '100% halal vlees · dagelijks vers bereid';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_cover_title" varchar DEFAULT 'Vers van de grill.';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_cover_intro" varchar DEFAULT 'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_cover_services" varchar DEFAULT 'Afhalen · Bezorgen · Catering';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_pizza_title" varchar DEFAULT 'Pizza’s';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_grill_title" varchar DEFAULT 'Grill en kapsalon';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_halal_title" varchar DEFAULT '100% halal vlees';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_halal_note" varchar DEFAULT 'Dagelijks vers bereid';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_promise_title" varchar DEFAULT '100% halal gecertificeerd vlees';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_promise_note" varchar DEFAULT 'Dagelijks vers bereid, sinds 2019';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_order_title" varchar DEFAULT 'Zo bestel je';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_pickup_note" varchar DEFAULT 'Bestel online en kies je afhaalmoment';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_delivery_note" varchar DEFAULT 'Zoek op Mino Grill & Toast';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_address_note" varchar DEFAULT 'ruim gratis parkeren';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_catering_title" varchar DEFAULT 'Catering';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_catering_text" varchar DEFAULT 'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.';
  ALTER TABLE "menu_designs" ADD COLUMN "menucard_menucard_extra_note" varchar DEFAULT 'DHL- en Mondial Relay-punt';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_name" varchar;
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_special_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_special_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_special_panel_intro" varchar DEFAULT 'Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_classic_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_classic_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_one_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_one_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_two_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_two_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_three_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_trio_three_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_eyebrow" varchar DEFAULT 'Van de grill · 100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_left_intro" varchar DEFAULT 'Met rijst of patat, salade en saus';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_panel_title" varchar DEFAULT 'Spareribs';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_right_intro" varchar DEFAULT 'Met patat, salade en saus naar keuze';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_grill_box_note" varchar DEFAULT 'Met patat en salade';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_left_intro" varchar DEFAULT 'Met salade en saus naar keuze';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_box_title" varchar DEFAULT 'Patat';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_middle_intro" varchar DEFAULT 'Dunne Turkse pizza (lahmacun)';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_snacks_right_intro" varchar DEFAULT 'Mino burger: huisgemaakte runderburger van 120 gram';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_creme_creme_extra_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_flap_eyebrow" varchar DEFAULT 'Snel en lekker';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_flap_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_order_title" varchar DEFAULT 'Zo bestel je.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_address_note" varchar DEFAULT 'ruim gratis parkeren';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_qr_label" varchar DEFAULT 'QR · Thuisbezorgd';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_qr_title" varchar DEFAULT 'Laat bezorgen via Thuisbezorgd';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_qr_rating" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_qr_note" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_cover_title" varchar DEFAULT 'Elke dag';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_cover_accent" varchar DEFAULT 'vers.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_cover_intro" varchar DEFAULT 'Afhalen, bezorgen en catering in Alkmaar.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_cover_tagline" varchar DEFAULT 'Pizza · Döner · Kapsalon · Schotels · 100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_left_eyebrow" varchar DEFAULT 'Uit de oven';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_left_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_left_note" varchar DEFAULT 'Het complete menu staat op minomarkt.nl';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_middle_eyebrow" varchar DEFAULT '100% halal';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_middle_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_middle_panel_title" varchar DEFAULT 'Spareribs';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_right_eyebrow" varchar DEFAULT 'Dagelijks vers';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_right_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_trifold_trifold_right_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_grill_title" varchar DEFAULT 'Van de';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_grill_accent" varchar DEFAULT 'grill.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_grill_aside" varchar DEFAULT '100% halal vlees';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_kapsalon_eyebrow" varchar DEFAULT 'Klein of groot';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_kapsalon_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_table_table_kapsalon_box_title" varchar DEFAULT 'Dönerbox';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_grillmenu_grillmenu_front_eyebrow" varchar DEFAULT 'Menukaart · Afhalen en bezorgen';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_grillmenu_grillmenu_front_title" varchar DEFAULT '';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_grillmenu_grillmenu_front_intro" varchar DEFAULT 'Elke dag vers bereid met 100% halal vlees en kip.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_grillmenu_grillmenu_tagline" varchar DEFAULT '100% halal vlees · dagelijks vers bereid';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_cover_title" varchar DEFAULT 'Vers van de grill.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_cover_intro" varchar DEFAULT 'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_cover_services" varchar DEFAULT 'Afhalen · Bezorgen · Catering';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_pizza_title" varchar DEFAULT 'Pizza’s';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_grill_title" varchar DEFAULT 'Grill en kapsalon';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_halal_title" varchar DEFAULT '100% halal vlees';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_halal_note" varchar DEFAULT 'Dagelijks vers bereid';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_promise_title" varchar DEFAULT '100% halal gecertificeerd vlees';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_promise_note" varchar DEFAULT 'Dagelijks vers bereid, sinds 2019';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_order_title" varchar DEFAULT 'Zo bestel je';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_pickup_note" varchar DEFAULT 'Bestel online en kies je afhaalmoment';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_delivery_note" varchar DEFAULT 'Zoek op Mino Grill & Toast';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_address_note" varchar DEFAULT 'ruim gratis parkeren';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_catering_title" varchar DEFAULT 'Catering';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_catering_text" varchar DEFAULT 'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.';
  ALTER TABLE "_menu_designs_v" ADD COLUMN "version_menucard_menucard_extra_note" varchar DEFAULT 'DHL- en Mondial Relay-punt';
  UPDATE "menu_designs" SET "name" = "words"."name", "creme_creme_special_title" = "words"."creme_creme_special_title", "creme_creme_special_eyebrow" = "words"."creme_creme_special_eyebrow", "creme_creme_special_panel_intro" = "words"."creme_creme_special_panel_intro", "creme_creme_classic_title" = "words"."creme_creme_classic_title", "creme_creme_classic_eyebrow" = "words"."creme_creme_classic_eyebrow", "creme_creme_trio_one_title" = "words"."creme_creme_trio_one_title", "creme_creme_trio_one_eyebrow" = "words"."creme_creme_trio_one_eyebrow", "creme_creme_trio_two_title" = "words"."creme_creme_trio_two_title", "creme_creme_trio_two_eyebrow" = "words"."creme_creme_trio_two_eyebrow", "creme_creme_trio_three_title" = "words"."creme_creme_trio_three_title", "creme_creme_trio_three_eyebrow" = "words"."creme_creme_trio_three_eyebrow", "creme_creme_grill_title" = "words"."creme_creme_grill_title", "creme_creme_grill_eyebrow" = "words"."creme_creme_grill_eyebrow", "creme_creme_grill_left_intro" = "words"."creme_creme_grill_left_intro", "creme_creme_grill_panel_title" = "words"."creme_creme_grill_panel_title", "creme_creme_grill_right_intro" = "words"."creme_creme_grill_right_intro", "creme_creme_grill_box_title" = "words"."creme_creme_grill_box_title", "creme_creme_grill_box_note" = "words"."creme_creme_grill_box_note", "creme_creme_snacks_title" = "words"."creme_creme_snacks_title", "creme_creme_snacks_eyebrow" = "words"."creme_creme_snacks_eyebrow", "creme_creme_snacks_left_intro" = "words"."creme_creme_snacks_left_intro", "creme_creme_snacks_box_title" = "words"."creme_creme_snacks_box_title", "creme_creme_snacks_middle_intro" = "words"."creme_creme_snacks_middle_intro", "creme_creme_snacks_right_intro" = "words"."creme_creme_snacks_right_intro", "creme_creme_extra_eyebrow" = "words"."creme_creme_extra_eyebrow", "trifold_trifold_flap_eyebrow" = "words"."trifold_trifold_flap_eyebrow", "trifold_trifold_flap_title" = "words"."trifold_trifold_flap_title", "trifold_trifold_order_title" = "words"."trifold_trifold_order_title", "trifold_trifold_address_note" = "words"."trifold_trifold_address_note", "trifold_trifold_qr_label" = "words"."trifold_trifold_qr_label", "trifold_trifold_qr_title" = "words"."trifold_trifold_qr_title", "trifold_trifold_qr_rating" = "words"."trifold_trifold_qr_rating", "trifold_trifold_qr_note" = "words"."trifold_trifold_qr_note", "trifold_trifold_cover_title" = "words"."trifold_trifold_cover_title", "trifold_trifold_cover_accent" = "words"."trifold_trifold_cover_accent", "trifold_trifold_cover_intro" = "words"."trifold_trifold_cover_intro", "trifold_trifold_cover_tagline" = "words"."trifold_trifold_cover_tagline", "trifold_trifold_left_eyebrow" = "words"."trifold_trifold_left_eyebrow", "trifold_trifold_left_title" = "words"."trifold_trifold_left_title", "trifold_trifold_left_note" = "words"."trifold_trifold_left_note", "trifold_trifold_middle_eyebrow" = "words"."trifold_trifold_middle_eyebrow", "trifold_trifold_middle_title" = "words"."trifold_trifold_middle_title", "trifold_trifold_middle_panel_title" = "words"."trifold_trifold_middle_panel_title", "trifold_trifold_right_eyebrow" = "words"."trifold_trifold_right_eyebrow", "trifold_trifold_right_title" = "words"."trifold_trifold_right_title", "trifold_trifold_right_box_title" = "words"."trifold_trifold_right_box_title", "table_table_grill_title" = "words"."table_table_grill_title", "table_table_grill_accent" = "words"."table_table_grill_accent", "table_table_grill_aside" = "words"."table_table_grill_aside", "table_table_kapsalon_eyebrow" = "words"."table_table_kapsalon_eyebrow", "table_table_kapsalon_title" = "words"."table_table_kapsalon_title", "table_table_kapsalon_box_title" = "words"."table_table_kapsalon_box_title", "grillmenu_grillmenu_front_eyebrow" = "words"."grillmenu_grillmenu_front_eyebrow", "grillmenu_grillmenu_front_title" = "words"."grillmenu_grillmenu_front_title", "grillmenu_grillmenu_front_intro" = "words"."grillmenu_grillmenu_front_intro", "grillmenu_grillmenu_tagline" = "words"."grillmenu_grillmenu_tagline", "menucard_menucard_cover_title" = "words"."menucard_menucard_cover_title", "menucard_menucard_cover_intro" = "words"."menucard_menucard_cover_intro", "menucard_menucard_cover_services" = "words"."menucard_menucard_cover_services", "menucard_menucard_pizza_title" = "words"."menucard_menucard_pizza_title", "menucard_menucard_grill_title" = "words"."menucard_menucard_grill_title", "menucard_menucard_halal_title" = "words"."menucard_menucard_halal_title", "menucard_menucard_halal_note" = "words"."menucard_menucard_halal_note", "menucard_menucard_promise_title" = "words"."menucard_menucard_promise_title", "menucard_menucard_promise_note" = "words"."menucard_menucard_promise_note", "menucard_menucard_order_title" = "words"."menucard_menucard_order_title", "menucard_menucard_pickup_note" = "words"."menucard_menucard_pickup_note", "menucard_menucard_delivery_note" = "words"."menucard_menucard_delivery_note", "menucard_menucard_address_note" = "words"."menucard_menucard_address_note", "menucard_menucard_catering_title" = "words"."menucard_menucard_catering_title", "menucard_menucard_catering_text" = "words"."menucard_menucard_catering_text", "menucard_menucard_extra_note" = "words"."menucard_menucard_extra_note" FROM "menu_designs_locales" "words" WHERE "words"."_parent_id" = "menu_designs"."id" AND "words"."_locale" = 'nl';
  UPDATE "_menu_designs_v" SET "version_name" = "words"."version_name", "version_creme_creme_special_title" = "words"."version_creme_creme_special_title", "version_creme_creme_special_eyebrow" = "words"."version_creme_creme_special_eyebrow", "version_creme_creme_special_panel_intro" = "words"."version_creme_creme_special_panel_intro", "version_creme_creme_classic_title" = "words"."version_creme_creme_classic_title", "version_creme_creme_classic_eyebrow" = "words"."version_creme_creme_classic_eyebrow", "version_creme_creme_trio_one_title" = "words"."version_creme_creme_trio_one_title", "version_creme_creme_trio_one_eyebrow" = "words"."version_creme_creme_trio_one_eyebrow", "version_creme_creme_trio_two_title" = "words"."version_creme_creme_trio_two_title", "version_creme_creme_trio_two_eyebrow" = "words"."version_creme_creme_trio_two_eyebrow", "version_creme_creme_trio_three_title" = "words"."version_creme_creme_trio_three_title", "version_creme_creme_trio_three_eyebrow" = "words"."version_creme_creme_trio_three_eyebrow", "version_creme_creme_grill_title" = "words"."version_creme_creme_grill_title", "version_creme_creme_grill_eyebrow" = "words"."version_creme_creme_grill_eyebrow", "version_creme_creme_grill_left_intro" = "words"."version_creme_creme_grill_left_intro", "version_creme_creme_grill_panel_title" = "words"."version_creme_creme_grill_panel_title", "version_creme_creme_grill_right_intro" = "words"."version_creme_creme_grill_right_intro", "version_creme_creme_grill_box_title" = "words"."version_creme_creme_grill_box_title", "version_creme_creme_grill_box_note" = "words"."version_creme_creme_grill_box_note", "version_creme_creme_snacks_title" = "words"."version_creme_creme_snacks_title", "version_creme_creme_snacks_eyebrow" = "words"."version_creme_creme_snacks_eyebrow", "version_creme_creme_snacks_left_intro" = "words"."version_creme_creme_snacks_left_intro", "version_creme_creme_snacks_box_title" = "words"."version_creme_creme_snacks_box_title", "version_creme_creme_snacks_middle_intro" = "words"."version_creme_creme_snacks_middle_intro", "version_creme_creme_snacks_right_intro" = "words"."version_creme_creme_snacks_right_intro", "version_creme_creme_extra_eyebrow" = "words"."version_creme_creme_extra_eyebrow", "version_trifold_trifold_flap_eyebrow" = "words"."version_trifold_trifold_flap_eyebrow", "version_trifold_trifold_flap_title" = "words"."version_trifold_trifold_flap_title", "version_trifold_trifold_order_title" = "words"."version_trifold_trifold_order_title", "version_trifold_trifold_address_note" = "words"."version_trifold_trifold_address_note", "version_trifold_trifold_qr_label" = "words"."version_trifold_trifold_qr_label", "version_trifold_trifold_qr_title" = "words"."version_trifold_trifold_qr_title", "version_trifold_trifold_qr_rating" = "words"."version_trifold_trifold_qr_rating", "version_trifold_trifold_qr_note" = "words"."version_trifold_trifold_qr_note", "version_trifold_trifold_cover_title" = "words"."version_trifold_trifold_cover_title", "version_trifold_trifold_cover_accent" = "words"."version_trifold_trifold_cover_accent", "version_trifold_trifold_cover_intro" = "words"."version_trifold_trifold_cover_intro", "version_trifold_trifold_cover_tagline" = "words"."version_trifold_trifold_cover_tagline", "version_trifold_trifold_left_eyebrow" = "words"."version_trifold_trifold_left_eyebrow", "version_trifold_trifold_left_title" = "words"."version_trifold_trifold_left_title", "version_trifold_trifold_left_note" = "words"."version_trifold_trifold_left_note", "version_trifold_trifold_middle_eyebrow" = "words"."version_trifold_trifold_middle_eyebrow", "version_trifold_trifold_middle_title" = "words"."version_trifold_trifold_middle_title", "version_trifold_trifold_middle_panel_title" = "words"."version_trifold_trifold_middle_panel_title", "version_trifold_trifold_right_eyebrow" = "words"."version_trifold_trifold_right_eyebrow", "version_trifold_trifold_right_title" = "words"."version_trifold_trifold_right_title", "version_trifold_trifold_right_box_title" = "words"."version_trifold_trifold_right_box_title", "version_table_table_grill_title" = "words"."version_table_table_grill_title", "version_table_table_grill_accent" = "words"."version_table_table_grill_accent", "version_table_table_grill_aside" = "words"."version_table_table_grill_aside", "version_table_table_kapsalon_eyebrow" = "words"."version_table_table_kapsalon_eyebrow", "version_table_table_kapsalon_title" = "words"."version_table_table_kapsalon_title", "version_table_table_kapsalon_box_title" = "words"."version_table_table_kapsalon_box_title", "version_grillmenu_grillmenu_front_eyebrow" = "words"."version_grillmenu_grillmenu_front_eyebrow", "version_grillmenu_grillmenu_front_title" = "words"."version_grillmenu_grillmenu_front_title", "version_grillmenu_grillmenu_front_intro" = "words"."version_grillmenu_grillmenu_front_intro", "version_grillmenu_grillmenu_tagline" = "words"."version_grillmenu_grillmenu_tagline", "version_menucard_menucard_cover_title" = "words"."version_menucard_menucard_cover_title", "version_menucard_menucard_cover_intro" = "words"."version_menucard_menucard_cover_intro", "version_menucard_menucard_cover_services" = "words"."version_menucard_menucard_cover_services", "version_menucard_menucard_pizza_title" = "words"."version_menucard_menucard_pizza_title", "version_menucard_menucard_grill_title" = "words"."version_menucard_menucard_grill_title", "version_menucard_menucard_halal_title" = "words"."version_menucard_menucard_halal_title", "version_menucard_menucard_halal_note" = "words"."version_menucard_menucard_halal_note", "version_menucard_menucard_promise_title" = "words"."version_menucard_menucard_promise_title", "version_menucard_menucard_promise_note" = "words"."version_menucard_menucard_promise_note", "version_menucard_menucard_order_title" = "words"."version_menucard_menucard_order_title", "version_menucard_menucard_pickup_note" = "words"."version_menucard_menucard_pickup_note", "version_menucard_menucard_delivery_note" = "words"."version_menucard_menucard_delivery_note", "version_menucard_menucard_address_note" = "words"."version_menucard_menucard_address_note", "version_menucard_menucard_catering_title" = "words"."version_menucard_menucard_catering_title", "version_menucard_menucard_catering_text" = "words"."version_menucard_menucard_catering_text", "version_menucard_menucard_extra_note" = "words"."version_menucard_menucard_extra_note" FROM "_menu_designs_v_locales" "words" WHERE "words"."_parent_id" = "_menu_designs_v"."id" AND "words"."_locale" = 'nl';
  DROP TABLE "menu_designs_locales" CASCADE;
  DROP TABLE "_menu_designs_v_locales" CASCADE;`)
}
