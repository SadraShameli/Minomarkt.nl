import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."_locales" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__pages_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__articles_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__questions_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__quotes_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__logos_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__menus_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__menu_designs_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TYPE "public"."enum__footer_v_published_locale" AS ENUM('nl', 'en', 'de', 'tr', 'ar', 'pl', 'uk');
  CREATE TABLE "pages_blocks_accordion_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_accordion_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_account_dashboard_locales" (
  	"heading" varchar,
  	"intro" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_bundle_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_cart_locales" (
  	"title" varchar DEFAULT 'Winkelmandje',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_catering_occasions_parts_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_catering_amounts_portions_locales" (
  	"name" varchar,
  	"advice" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_catering_questions_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_catering_locales" (
  	"title" varchar,
  	"text" varchar,
  	"start_text" varchar,
  	"button_text" varchar,
  	"occasions_title" varchar,
  	"amounts_title" varchar,
  	"request_title" varchar,
  	"request_text" varchar,
  	"request_first" varchar,
  	"request_second" varchar,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_button_text" varchar,
  	"reviews_title" varchar,
  	"reviews_button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_checkout_locales" (
  	"title" varchar DEFAULT 'Afrekenen',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_company_details_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_contact_questions_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_contact_locales" (
  	"title" varchar,
  	"text" varchar,
  	"phone_text" varchar,
  	"button_text" varchar,
  	"options_title" varchar,
  	"visit_title" varchar,
  	"visit_text" jsonb,
  	"details_button_text" varchar,
  	"form_title" varchar,
  	"form_text" varchar,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_counter_items_locales" (
  	"prefix" varchar,
  	"suffix" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_form_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_google_map_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_hero_header_compact_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_home_shop_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_home_catering_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_home_locales" (
  	"title" varchar,
  	"shop_text" varchar,
  	"catering_title" varchar,
  	"catering_text" varchar,
  	"catering_button_text" varchar,
  	"reviews_rating_text" varchar,
  	"steps_title" varchar,
  	"steps_first_title" varchar,
  	"steps_first_text" varchar,
  	"steps_second_title" varchar,
  	"steps_second_text" varchar,
  	"steps_third_title" varchar,
  	"steps_third_text" varchar,
  	"articles_title" varchar DEFAULT 'Uit de kennisbank',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_image_grid_items_locales" (
  	"link_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_image_grid_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_knowledge_base_locales" (
  	"title" varchar DEFAULT 'Alle artikelen',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_latest_articles_locales" (
  	"title" varchar DEFAULT 'Uit de kennisbank',
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_ordering_facts_locales" (
  	"title" varchar DEFAULT 'Praktische informatie',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_photo_gallery_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_product_overview_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_product_selection_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_shop_hero_buttons_locales" (
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_shop_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_slider_quote_locales" (
  	"title" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_split_content_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_split_content_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_split_icon_parts_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_split_icon_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_welcome_offer_benefits_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_blocks_welcome_offer_locales" (
  	"title" varchar DEFAULT 'Welkom bij Mino',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "pages_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_accordion_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_accordion_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_account_dashboard_locales" (
  	"heading" varchar,
  	"intro" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_bundle_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_cart_locales" (
  	"title" varchar DEFAULT 'Winkelmandje',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_catering_occasions_parts_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_catering_amounts_portions_locales" (
  	"name" varchar,
  	"advice" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_catering_questions_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_catering_locales" (
  	"title" varchar,
  	"text" varchar,
  	"start_text" varchar,
  	"button_text" varchar,
  	"occasions_title" varchar,
  	"amounts_title" varchar,
  	"request_title" varchar,
  	"request_text" varchar,
  	"request_first" varchar,
  	"request_second" varchar,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_button_text" varchar,
  	"reviews_title" varchar,
  	"reviews_button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_checkout_locales" (
  	"title" varchar DEFAULT 'Afrekenen',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_company_details_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_contact_questions_items_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_contact_locales" (
  	"title" varchar,
  	"text" varchar,
  	"phone_text" varchar,
  	"button_text" varchar,
  	"options_title" varchar,
  	"visit_title" varchar,
  	"visit_text" jsonb,
  	"details_button_text" varchar,
  	"form_title" varchar,
  	"form_text" varchar,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_counter_items_locales" (
  	"prefix" varchar,
  	"suffix" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_form_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_google_map_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_hero_header_compact_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_home_shop_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_home_catering_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_home_locales" (
  	"title" varchar,
  	"shop_text" varchar,
  	"catering_title" varchar,
  	"catering_text" varchar,
  	"catering_button_text" varchar,
  	"reviews_rating_text" varchar,
  	"steps_title" varchar,
  	"steps_first_title" varchar,
  	"steps_first_text" varchar,
  	"steps_second_title" varchar,
  	"steps_second_text" varchar,
  	"steps_third_title" varchar,
  	"steps_third_text" varchar,
  	"articles_title" varchar DEFAULT 'Uit de kennisbank',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_image_grid_items_locales" (
  	"link_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_image_grid_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_knowledge_base_locales" (
  	"title" varchar DEFAULT 'Alle artikelen',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_latest_articles_locales" (
  	"title" varchar DEFAULT 'Uit de kennisbank',
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_ordering_facts_locales" (
  	"title" varchar DEFAULT 'Praktische informatie',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_photo_gallery_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_product_overview_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_product_selection_locales" (
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_shop_hero_buttons_locales" (
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_shop_hero_locales" (
  	"eyebrow" varchar,
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_slider_quote_locales" (
  	"title" varchar,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_split_content_facts_locales" (
  	"label" varchar,
  	"description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_split_content_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_split_icon_parts_locales" (
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_split_icon_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_welcome_offer_benefits_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_blocks_welcome_offer_locales" (
  	"title" varchar DEFAULT 'Welkom bij Mino',
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_pages_v_locales" (
  	"version_title" varchar,
  	"version_text" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "articles_locales" (
  	"title" varchar,
  	"summary" varchar,
  	"text" jsonb,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_articles_v_locales" (
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_text" jsonb,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "topics_locales" (
  	"name" varchar NOT NULL,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "questions_locales" (
  	"question" varchar,
  	"answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_questions_v_locales" (
  	"version_question" varchar,
  	"version_answer" jsonb,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "question_groups_locales" (
  	"name" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "quotes_locales" (
  	"role" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_quotes_v_locales" (
  	"version_role" varchar,
  	"version_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "menus_items_children_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "menus_items_locales" (
  	"text" varchar,
  	"overview_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_menus_v_version_items_children_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_menus_v_version_items_locales" (
  	"text" varchar,
  	"overview_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "media_locales" (
  	"alternative_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "error_pages_locales" (
  	"not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL,
  	"not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_error_pages_v_locales" (
  	"version_not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL,
  	"version_not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "footer_locales" (
  	"newsletter_title" varchar,
  	"newsletter_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_footer_v_locales" (
  	"version_newsletter_title" varchar,
  	"version_newsletter_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "packages_page_locales" (
  	"title" varchar DEFAULT 'Pakketten en maaltijddeals',
  	"text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].',
  	"question" varchar DEFAULT 'Waar heb je trek in?',
  	"google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_packages_page_v_locales" (
  	"version_title" varchar DEFAULT 'Pakketten en maaltijddeals',
  	"version_text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].',
  	"version_question" varchar DEFAULT 'Waar heb je trek in?',
  	"version_google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].',
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "_pages_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_pages_v" ADD COLUMN "published_locale" "enum__pages_v_published_locale";
  ALTER TABLE "_articles_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_articles_v" ADD COLUMN "published_locale" "enum__articles_v_published_locale";
  ALTER TABLE "_questions_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_questions_v" ADD COLUMN "published_locale" "enum__questions_v_published_locale";
  ALTER TABLE "_quotes_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_quotes_v" ADD COLUMN "published_locale" "enum__quotes_v_published_locale";
  ALTER TABLE "_logos_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_logos_v" ADD COLUMN "published_locale" "enum__logos_v_published_locale";
  ALTER TABLE "_menus_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_menus_v" ADD COLUMN "published_locale" "enum__menus_v_published_locale";
  ALTER TABLE "_menu_designs_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_menu_designs_v" ADD COLUMN "published_locale" "enum__menu_designs_v_published_locale";
  ALTER TABLE "_footer_v" ADD COLUMN "snapshot" boolean;
  ALTER TABLE "_footer_v" ADD COLUMN "published_locale" "enum__footer_v_published_locale";
  ALTER TABLE "pages_blocks_accordion_items_locales" ADD CONSTRAINT "pages_blocks_accordion_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_accordion_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_accordion_locales" ADD CONSTRAINT "pages_blocks_accordion_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_accordion"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_account_dashboard_locales" ADD CONSTRAINT "pages_blocks_account_dashboard_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_account_dashboard"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_bundle_locales" ADD CONSTRAINT "pages_blocks_bundle_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_bundle"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cart_locales" ADD CONSTRAINT "pages_blocks_cart_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_cart"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_occasions_parts_locales" ADD CONSTRAINT "pages_blocks_catering_occasions_parts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering_occasions_parts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_amounts_portions_locales" ADD CONSTRAINT "pages_blocks_catering_amounts_portions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering_amounts_portions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_questions_items_locales" ADD CONSTRAINT "pages_blocks_catering_questions_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering_questions_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_locales" ADD CONSTRAINT "pages_blocks_catering_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_checkout_locales" ADD CONSTRAINT "pages_blocks_checkout_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_checkout"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_company_details_locales" ADD CONSTRAINT "pages_blocks_company_details_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_company_details"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact_questions_items_locales" ADD CONSTRAINT "pages_blocks_contact_questions_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_contact_questions_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact_locales" ADD CONSTRAINT "pages_blocks_contact_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_contact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_counter_items_locales" ADD CONSTRAINT "pages_blocks_counter_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_counter_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_form_locales" ADD CONSTRAINT "pages_blocks_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_google_map_locales" ADD CONSTRAINT "pages_blocks_google_map_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_google_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_hero_header_compact_locales" ADD CONSTRAINT "pages_blocks_hero_header_compact_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_hero_header_compact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_shop_facts_locales" ADD CONSTRAINT "pages_blocks_home_shop_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_home_shop_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_catering_facts_locales" ADD CONSTRAINT "pages_blocks_home_catering_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_home_catering_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_locales" ADD CONSTRAINT "pages_blocks_home_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items_locales" ADD CONSTRAINT "pages_blocks_image_grid_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_image_grid_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_locales" ADD CONSTRAINT "pages_blocks_image_grid_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_image_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_knowledge_base_locales" ADD CONSTRAINT "pages_blocks_knowledge_base_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_knowledge_base"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_latest_articles_locales" ADD CONSTRAINT "pages_blocks_latest_articles_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_latest_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_ordering_facts_locales" ADD CONSTRAINT "pages_blocks_ordering_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_ordering_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_photo_gallery_locales" ADD CONSTRAINT "pages_blocks_photo_gallery_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_photo_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_overview_locales" ADD CONSTRAINT "pages_blocks_product_overview_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_product_overview"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_selection_locales" ADD CONSTRAINT "pages_blocks_product_selection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_product_selection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_buttons_locales" ADD CONSTRAINT "pages_blocks_shop_hero_buttons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_shop_hero_buttons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_locales" ADD CONSTRAINT "pages_blocks_shop_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_shop_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_slider_quote_locales" ADD CONSTRAINT "pages_blocks_slider_quote_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_slider_quote"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content_facts_locales" ADD CONSTRAINT "pages_blocks_split_content_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_content_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content_locales" ADD CONSTRAINT "pages_blocks_split_content_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts_locales" ADD CONSTRAINT "pages_blocks_split_icon_parts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_icon_parts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_locales" ADD CONSTRAINT "pages_blocks_split_icon_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_icon"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_welcome_offer_benefits_locales" ADD CONSTRAINT "pages_blocks_welcome_offer_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_welcome_offer_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_welcome_offer_locales" ADD CONSTRAINT "pages_blocks_welcome_offer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_welcome_offer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_locales" ADD CONSTRAINT "pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion_items_locales" ADD CONSTRAINT "_pages_v_blocks_accordion_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_accordion_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion_locales" ADD CONSTRAINT "_pages_v_blocks_accordion_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_accordion"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_account_dashboard_locales" ADD CONSTRAINT "_pages_v_blocks_account_dashboard_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_account_dashboard"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_bundle_locales" ADD CONSTRAINT "_pages_v_blocks_bundle_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_bundle"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cart_locales" ADD CONSTRAINT "_pages_v_blocks_cart_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_cart"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts_locales" ADD CONSTRAINT "_pages_v_blocks_catering_occasions_parts_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering_occasions_parts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions_locales" ADD CONSTRAINT "_pages_v_blocks_catering_amounts_portions_locales_parent__fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering_amounts_portions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_questions_items_locales" ADD CONSTRAINT "_pages_v_blocks_catering_questions_items_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering_questions_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_locales" ADD CONSTRAINT "_pages_v_blocks_catering_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_checkout_locales" ADD CONSTRAINT "_pages_v_blocks_checkout_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_checkout"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_company_details_locales" ADD CONSTRAINT "_pages_v_blocks_company_details_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_company_details"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact_questions_items_locales" ADD CONSTRAINT "_pages_v_blocks_contact_questions_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_contact_questions_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact_locales" ADD CONSTRAINT "_pages_v_blocks_contact_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_contact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_counter_items_locales" ADD CONSTRAINT "_pages_v_blocks_counter_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_counter_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_form_locales" ADD CONSTRAINT "_pages_v_blocks_form_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_form"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_google_map_locales" ADD CONSTRAINT "_pages_v_blocks_google_map_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_google_map"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero_header_compact_locales" ADD CONSTRAINT "_pages_v_blocks_hero_header_compact_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_hero_header_compact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_shop_facts_locales" ADD CONSTRAINT "_pages_v_blocks_home_shop_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_home_shop_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_catering_facts_locales" ADD CONSTRAINT "_pages_v_blocks_home_catering_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_home_catering_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_locales" ADD CONSTRAINT "_pages_v_blocks_home_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items_locales" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_image_grid_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_locales" ADD CONSTRAINT "_pages_v_blocks_image_grid_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_image_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_knowledge_base_locales" ADD CONSTRAINT "_pages_v_blocks_knowledge_base_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_knowledge_base"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_latest_articles_locales" ADD CONSTRAINT "_pages_v_blocks_latest_articles_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_latest_articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_ordering_facts_locales" ADD CONSTRAINT "_pages_v_blocks_ordering_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_ordering_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_photo_gallery_locales" ADD CONSTRAINT "_pages_v_blocks_photo_gallery_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_photo_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_overview_locales" ADD CONSTRAINT "_pages_v_blocks_product_overview_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_product_overview"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_selection_locales" ADD CONSTRAINT "_pages_v_blocks_product_selection_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_product_selection"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons_locales" ADD CONSTRAINT "_pages_v_blocks_shop_hero_buttons_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_shop_hero_buttons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_locales" ADD CONSTRAINT "_pages_v_blocks_shop_hero_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_shop_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_slider_quote_locales" ADD CONSTRAINT "_pages_v_blocks_slider_quote_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_slider_quote"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content_facts_locales" ADD CONSTRAINT "_pages_v_blocks_split_content_facts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_content_facts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content_locales" ADD CONSTRAINT "_pages_v_blocks_split_content_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts_locales" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_icon_parts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_locales" ADD CONSTRAINT "_pages_v_blocks_split_icon_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_icon"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_welcome_offer_benefits_locales" ADD CONSTRAINT "_pages_v_blocks_welcome_offer_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_welcome_offer_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_welcome_offer_locales" ADD CONSTRAINT "_pages_v_blocks_welcome_offer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_welcome_offer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_locales" ADD CONSTRAINT "_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles_locales" ADD CONSTRAINT "articles_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_articles_v_locales" ADD CONSTRAINT "_articles_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_articles_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "topics_locales" ADD CONSTRAINT "topics_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "questions_locales" ADD CONSTRAINT "questions_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_questions_v_locales" ADD CONSTRAINT "_questions_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_questions_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "question_groups_locales" ADD CONSTRAINT "question_groups_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."question_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "quotes_locales" ADD CONSTRAINT "quotes_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_quotes_v_locales" ADD CONSTRAINT "_quotes_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_quotes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_items_children_locales" ADD CONSTRAINT "menus_items_children_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menus_items_children"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_items_locales" ADD CONSTRAINT "menus_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menus_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children_locales" ADD CONSTRAINT "_menus_v_version_items_children_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_menus_v_version_items_children"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_locales" ADD CONSTRAINT "_menus_v_version_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_menus_v_version_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media_locales" ADD CONSTRAINT "media_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "error_pages_locales" ADD CONSTRAINT "error_pages_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."error_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_error_pages_v_locales" ADD CONSTRAINT "_error_pages_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_error_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_locales" ADD CONSTRAINT "footer_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_footer_v_locales" ADD CONSTRAINT "_footer_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_footer_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "packages_page_locales" ADD CONSTRAINT "packages_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."packages_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_packages_page_v_locales" ADD CONSTRAINT "_packages_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_packages_page_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "pages_blocks_accordion_items_locales_locale_parent_id_unique" ON "pages_blocks_accordion_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_accordion_items_locales_parent_id_idx" ON "pages_blocks_accordion_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_accordion_locales_locale_parent_id_unique" ON "pages_blocks_accordion_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_accordion_locales_parent_id_idx" ON "pages_blocks_accordion_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_account_dashboard_locales_locale_parent_id_uniq" ON "pages_blocks_account_dashboard_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_account_dashboard_locales_parent_id_idx" ON "pages_blocks_account_dashboard_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_bundle_locales_locale_parent_id_unique" ON "pages_blocks_bundle_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_bundle_locales_parent_id_idx" ON "pages_blocks_bundle_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_cart_locales_locale_parent_id_unique" ON "pages_blocks_cart_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_cart_locales_parent_id_idx" ON "pages_blocks_cart_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_catering_occasions_parts_locales_locale_parent_" ON "pages_blocks_catering_occasions_parts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_catering_occasions_parts_locales_parent_id_idx" ON "pages_blocks_catering_occasions_parts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_catering_amounts_portions_locales_locale_parent" ON "pages_blocks_catering_amounts_portions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_catering_amounts_portions_locales_parent_id_idx" ON "pages_blocks_catering_amounts_portions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_catering_questions_items_locales_locale_parent_" ON "pages_blocks_catering_questions_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_catering_questions_items_locales_parent_id_idx" ON "pages_blocks_catering_questions_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_catering_locales_locale_parent_id_unique" ON "pages_blocks_catering_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_catering_locales_parent_id_idx" ON "pages_blocks_catering_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_checkout_locales_locale_parent_id_unique" ON "pages_blocks_checkout_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_checkout_locales_parent_id_idx" ON "pages_blocks_checkout_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_company_details_locales_locale_parent_id_unique" ON "pages_blocks_company_details_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_company_details_locales_parent_id_idx" ON "pages_blocks_company_details_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_contact_questions_items_locales_locale_parent_i" ON "pages_blocks_contact_questions_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_contact_questions_items_locales_parent_id_idx" ON "pages_blocks_contact_questions_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_contact_locales_locale_parent_id_unique" ON "pages_blocks_contact_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_contact_locales_parent_id_idx" ON "pages_blocks_contact_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_counter_items_locales_locale_parent_id_unique" ON "pages_blocks_counter_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_counter_items_locales_parent_id_idx" ON "pages_blocks_counter_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_form_locales_locale_parent_id_unique" ON "pages_blocks_form_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_form_locales_parent_id_idx" ON "pages_blocks_form_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_google_map_locales_locale_parent_id_unique" ON "pages_blocks_google_map_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_google_map_locales_parent_id_idx" ON "pages_blocks_google_map_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_hero_header_compact_locales_locale_parent_id_un" ON "pages_blocks_hero_header_compact_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_hero_header_compact_locales_parent_id_idx" ON "pages_blocks_hero_header_compact_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_home_shop_facts_locales_locale_parent_id_unique" ON "pages_blocks_home_shop_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_home_shop_facts_locales_parent_id_idx" ON "pages_blocks_home_shop_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_home_catering_facts_locales_locale_parent_id_un" ON "pages_blocks_home_catering_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_home_catering_facts_locales_parent_id_idx" ON "pages_blocks_home_catering_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_home_locales_locale_parent_id_unique" ON "pages_blocks_home_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_home_locales_parent_id_idx" ON "pages_blocks_home_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_image_grid_items_locales_locale_parent_id_uniqu" ON "pages_blocks_image_grid_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_image_grid_items_locales_parent_id_idx" ON "pages_blocks_image_grid_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_image_grid_locales_locale_parent_id_unique" ON "pages_blocks_image_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_image_grid_locales_parent_id_idx" ON "pages_blocks_image_grid_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_knowledge_base_locales_locale_parent_id_unique" ON "pages_blocks_knowledge_base_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_knowledge_base_locales_parent_id_idx" ON "pages_blocks_knowledge_base_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_latest_articles_locales_locale_parent_id_unique" ON "pages_blocks_latest_articles_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_latest_articles_locales_parent_id_idx" ON "pages_blocks_latest_articles_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_ordering_facts_locales_locale_parent_id_unique" ON "pages_blocks_ordering_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_ordering_facts_locales_parent_id_idx" ON "pages_blocks_ordering_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_photo_gallery_locales_locale_parent_id_unique" ON "pages_blocks_photo_gallery_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_photo_gallery_locales_parent_id_idx" ON "pages_blocks_photo_gallery_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_product_overview_locales_locale_parent_id_uniqu" ON "pages_blocks_product_overview_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_product_overview_locales_parent_id_idx" ON "pages_blocks_product_overview_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_product_selection_locales_locale_parent_id_uniq" ON "pages_blocks_product_selection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_product_selection_locales_parent_id_idx" ON "pages_blocks_product_selection_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_shop_hero_buttons_locales_locale_parent_id_uniq" ON "pages_blocks_shop_hero_buttons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_shop_hero_buttons_locales_parent_id_idx" ON "pages_blocks_shop_hero_buttons_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_shop_hero_locales_locale_parent_id_unique" ON "pages_blocks_shop_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_shop_hero_locales_parent_id_idx" ON "pages_blocks_shop_hero_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_slider_quote_locales_locale_parent_id_unique" ON "pages_blocks_slider_quote_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_slider_quote_locales_parent_id_idx" ON "pages_blocks_slider_quote_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_split_content_facts_locales_locale_parent_id_un" ON "pages_blocks_split_content_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_split_content_facts_locales_parent_id_idx" ON "pages_blocks_split_content_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_split_content_locales_locale_parent_id_unique" ON "pages_blocks_split_content_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_split_content_locales_parent_id_idx" ON "pages_blocks_split_content_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_split_icon_parts_locales_locale_parent_id_uniqu" ON "pages_blocks_split_icon_parts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_split_icon_parts_locales_parent_id_idx" ON "pages_blocks_split_icon_parts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_split_icon_locales_locale_parent_id_unique" ON "pages_blocks_split_icon_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_split_icon_locales_parent_id_idx" ON "pages_blocks_split_icon_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_welcome_offer_benefits_locales_locale_parent_id" ON "pages_blocks_welcome_offer_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_welcome_offer_benefits_locales_parent_id_idx" ON "pages_blocks_welcome_offer_benefits_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_blocks_welcome_offer_locales_locale_parent_id_unique" ON "pages_blocks_welcome_offer_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_blocks_welcome_offer_locales_parent_id_idx" ON "pages_blocks_welcome_offer_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "pages_locales_locale_parent_id_unique" ON "pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "pages_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_accordion_items_locales_locale_parent_id_uni" ON "_pages_v_blocks_accordion_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_accordion_items_locales_parent_id_idx" ON "_pages_v_blocks_accordion_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_accordion_locales_locale_parent_id_unique" ON "_pages_v_blocks_accordion_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_accordion_locales_parent_id_idx" ON "_pages_v_blocks_accordion_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_account_dashboard_locales_locale_parent_id_u" ON "_pages_v_blocks_account_dashboard_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_account_dashboard_locales_parent_id_idx" ON "_pages_v_blocks_account_dashboard_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_bundle_locales_locale_parent_id_unique" ON "_pages_v_blocks_bundle_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_bundle_locales_parent_id_idx" ON "_pages_v_blocks_bundle_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_cart_locales_locale_parent_id_unique" ON "_pages_v_blocks_cart_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_cart_locales_parent_id_idx" ON "_pages_v_blocks_cart_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_catering_occasions_parts_locales_locale_pare" ON "_pages_v_blocks_catering_occasions_parts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_locales_parent__idx" ON "_pages_v_blocks_catering_occasions_parts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_catering_amounts_portions_locales_locale_par" ON "_pages_v_blocks_catering_amounts_portions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_amounts_portions_locales_parent_idx" ON "_pages_v_blocks_catering_amounts_portions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_catering_questions_items_locales_locale_pare" ON "_pages_v_blocks_catering_questions_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_items_locales_parent__idx" ON "_pages_v_blocks_catering_questions_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_catering_locales_locale_parent_id_unique" ON "_pages_v_blocks_catering_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_locales_parent_id_idx" ON "_pages_v_blocks_catering_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_checkout_locales_locale_parent_id_unique" ON "_pages_v_blocks_checkout_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_checkout_locales_parent_id_idx" ON "_pages_v_blocks_checkout_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_company_details_locales_locale_parent_id_uni" ON "_pages_v_blocks_company_details_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_company_details_locales_parent_id_idx" ON "_pages_v_blocks_company_details_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_contact_questions_items_locales_locale_paren" ON "_pages_v_blocks_contact_questions_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_contact_questions_items_locales_parent_i_idx" ON "_pages_v_blocks_contact_questions_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_contact_locales_locale_parent_id_unique" ON "_pages_v_blocks_contact_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_contact_locales_parent_id_idx" ON "_pages_v_blocks_contact_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_counter_items_locales_locale_parent_id_uniqu" ON "_pages_v_blocks_counter_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_counter_items_locales_parent_id_idx" ON "_pages_v_blocks_counter_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_form_locales_locale_parent_id_unique" ON "_pages_v_blocks_form_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_form_locales_parent_id_idx" ON "_pages_v_blocks_form_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_google_map_locales_locale_parent_id_unique" ON "_pages_v_blocks_google_map_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_google_map_locales_parent_id_idx" ON "_pages_v_blocks_google_map_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_hero_header_compact_locales_locale_parent_id" ON "_pages_v_blocks_hero_header_compact_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_hero_header_compact_locales_parent_id_idx" ON "_pages_v_blocks_hero_header_compact_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_home_shop_facts_locales_locale_parent_id_uni" ON "_pages_v_blocks_home_shop_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_locales_parent_id_idx" ON "_pages_v_blocks_home_shop_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_home_catering_facts_locales_locale_parent_id" ON "_pages_v_blocks_home_catering_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_home_catering_facts_locales_parent_id_idx" ON "_pages_v_blocks_home_catering_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_home_locales_locale_parent_id_unique" ON "_pages_v_blocks_home_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_home_locales_parent_id_idx" ON "_pages_v_blocks_home_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_image_grid_items_locales_locale_parent_id_un" ON "_pages_v_blocks_image_grid_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_locales_parent_id_idx" ON "_pages_v_blocks_image_grid_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_image_grid_locales_locale_parent_id_unique" ON "_pages_v_blocks_image_grid_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_image_grid_locales_parent_id_idx" ON "_pages_v_blocks_image_grid_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_knowledge_base_locales_locale_parent_id_uniq" ON "_pages_v_blocks_knowledge_base_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_knowledge_base_locales_parent_id_idx" ON "_pages_v_blocks_knowledge_base_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_latest_articles_locales_locale_parent_id_uni" ON "_pages_v_blocks_latest_articles_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_latest_articles_locales_parent_id_idx" ON "_pages_v_blocks_latest_articles_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_ordering_facts_locales_locale_parent_id_uniq" ON "_pages_v_blocks_ordering_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_ordering_facts_locales_parent_id_idx" ON "_pages_v_blocks_ordering_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_photo_gallery_locales_locale_parent_id_uniqu" ON "_pages_v_blocks_photo_gallery_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_photo_gallery_locales_parent_id_idx" ON "_pages_v_blocks_photo_gallery_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_product_overview_locales_locale_parent_id_un" ON "_pages_v_blocks_product_overview_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_product_overview_locales_parent_id_idx" ON "_pages_v_blocks_product_overview_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_product_selection_locales_locale_parent_id_u" ON "_pages_v_blocks_product_selection_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_product_selection_locales_parent_id_idx" ON "_pages_v_blocks_product_selection_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_shop_hero_buttons_locales_locale_parent_id_u" ON "_pages_v_blocks_shop_hero_buttons_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_locales_parent_id_idx" ON "_pages_v_blocks_shop_hero_buttons_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_shop_hero_locales_locale_parent_id_unique" ON "_pages_v_blocks_shop_hero_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_locales_parent_id_idx" ON "_pages_v_blocks_shop_hero_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_slider_quote_locales_locale_parent_id_unique" ON "_pages_v_blocks_slider_quote_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_slider_quote_locales_parent_id_idx" ON "_pages_v_blocks_slider_quote_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_split_content_facts_locales_locale_parent_id" ON "_pages_v_blocks_split_content_facts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_split_content_facts_locales_parent_id_idx" ON "_pages_v_blocks_split_content_facts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_split_content_locales_locale_parent_id_uniqu" ON "_pages_v_blocks_split_content_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_split_content_locales_parent_id_idx" ON "_pages_v_blocks_split_content_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_split_icon_parts_locales_locale_parent_id_un" ON "_pages_v_blocks_split_icon_parts_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_locales_parent_id_idx" ON "_pages_v_blocks_split_icon_parts_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_split_icon_locales_locale_parent_id_unique" ON "_pages_v_blocks_split_icon_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_split_icon_locales_parent_id_idx" ON "_pages_v_blocks_split_icon_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_welcome_offer_benefits_locales_locale_parent" ON "_pages_v_blocks_welcome_offer_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_welcome_offer_benefits_locales_parent_id_idx" ON "_pages_v_blocks_welcome_offer_benefits_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_blocks_welcome_offer_locales_locale_parent_id_uniqu" ON "_pages_v_blocks_welcome_offer_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_blocks_welcome_offer_locales_parent_id_idx" ON "_pages_v_blocks_welcome_offer_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_pages_v_locales_locale_parent_id_unique" ON "_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_pages_v_locales_parent_id_idx" ON "_pages_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "articles_locales_locale_parent_id_unique" ON "articles_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "articles_locales_parent_id_idx" ON "articles_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_articles_v_locales_locale_parent_id_unique" ON "_articles_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_articles_v_locales_parent_id_idx" ON "_articles_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "topics_locales_locale_parent_id_unique" ON "topics_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "topics_locales_parent_id_idx" ON "topics_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "questions_locales_locale_parent_id_unique" ON "questions_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "questions_locales_parent_id_idx" ON "questions_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_questions_v_locales_locale_parent_id_unique" ON "_questions_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_questions_v_locales_parent_id_idx" ON "_questions_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "question_groups_locales_locale_parent_id_unique" ON "question_groups_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "question_groups_locales_parent_id_idx" ON "question_groups_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "quotes_locales_locale_parent_id_unique" ON "quotes_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "quotes_locales_parent_id_idx" ON "quotes_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_quotes_v_locales_locale_parent_id_unique" ON "_quotes_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_quotes_v_locales_parent_id_idx" ON "_quotes_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "menus_items_children_locales_locale_parent_id_unique" ON "menus_items_children_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "menus_items_children_locales_parent_id_idx" ON "menus_items_children_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "menus_items_locales_locale_parent_id_unique" ON "menus_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "menus_items_locales_parent_id_idx" ON "menus_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_menus_v_version_items_children_locales_locale_parent_id_uni" ON "_menus_v_version_items_children_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_menus_v_version_items_children_locales_parent_id_idx" ON "_menus_v_version_items_children_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_menus_v_version_items_locales_locale_parent_id_unique" ON "_menus_v_version_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_menus_v_version_items_locales_parent_id_idx" ON "_menus_v_version_items_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "media_locales_locale_parent_id_unique" ON "media_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "media_locales_parent_id_idx" ON "media_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "error_pages_locales_locale_parent_id_unique" ON "error_pages_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "error_pages_locales_parent_id_idx" ON "error_pages_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_error_pages_v_locales_locale_parent_id_unique" ON "_error_pages_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_error_pages_v_locales_parent_id_idx" ON "_error_pages_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "footer_locales_locale_parent_id_unique" ON "footer_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "footer_locales_parent_id_idx" ON "footer_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_footer_v_locales_locale_parent_id_unique" ON "_footer_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_footer_v_locales_parent_id_idx" ON "_footer_v_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "packages_page_locales_locale_parent_id_unique" ON "packages_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "packages_page_locales_parent_id_idx" ON "packages_page_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_packages_page_v_locales_locale_parent_id_unique" ON "_packages_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_packages_page_v_locales_parent_id_idx" ON "_packages_page_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_snapshot_idx" ON "_pages_v" USING btree ("snapshot");
  CREATE INDEX "_pages_v_published_locale_idx" ON "_pages_v" USING btree ("published_locale");
  CREATE INDEX "_articles_v_snapshot_idx" ON "_articles_v" USING btree ("snapshot");
  CREATE INDEX "_articles_v_published_locale_idx" ON "_articles_v" USING btree ("published_locale");
  CREATE INDEX "_questions_v_snapshot_idx" ON "_questions_v" USING btree ("snapshot");
  CREATE INDEX "_questions_v_published_locale_idx" ON "_questions_v" USING btree ("published_locale");
  CREATE INDEX "_quotes_v_snapshot_idx" ON "_quotes_v" USING btree ("snapshot");
  CREATE INDEX "_quotes_v_published_locale_idx" ON "_quotes_v" USING btree ("published_locale");
  CREATE INDEX "_logos_v_snapshot_idx" ON "_logos_v" USING btree ("snapshot");
  CREATE INDEX "_logos_v_published_locale_idx" ON "_logos_v" USING btree ("published_locale");
  CREATE INDEX "_menus_v_snapshot_idx" ON "_menus_v" USING btree ("snapshot");
  CREATE INDEX "_menus_v_published_locale_idx" ON "_menus_v" USING btree ("published_locale");
  CREATE INDEX "_menu_designs_v_snapshot_idx" ON "_menu_designs_v" USING btree ("snapshot");
  CREATE INDEX "_menu_designs_v_published_locale_idx" ON "_menu_designs_v" USING btree ("published_locale");
  CREATE INDEX "_footer_v_snapshot_idx" ON "_footer_v" USING btree ("snapshot");
  CREATE INDEX "_footer_v_published_locale_idx" ON "_footer_v" USING btree ("published_locale");
  INSERT INTO "pages_blocks_accordion_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "pages_blocks_accordion_items";
  INSERT INTO "pages_blocks_accordion_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_accordion";
  INSERT INTO "pages_blocks_account_dashboard_locales" ("heading", "intro", "_locale", "_parent_id") SELECT "heading", "intro", 'nl'::"_locales", "id" FROM "pages_blocks_account_dashboard";
  INSERT INTO "pages_blocks_bundle_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "pages_blocks_bundle";
  INSERT INTO "pages_blocks_cart_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_cart";
  INSERT INTO "pages_blocks_catering_occasions_parts_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_catering_occasions_parts";
  INSERT INTO "pages_blocks_catering_amounts_portions_locales" ("name", "advice", "_locale", "_parent_id") SELECT "name", "advice", 'nl'::"_locales", "id" FROM "pages_blocks_catering_amounts_portions";
  INSERT INTO "pages_blocks_catering_questions_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "pages_blocks_catering_questions_items";
  INSERT INTO "pages_blocks_catering_locales" ("title", "text", "start_text", "button_text", "occasions_title", "amounts_title", "request_title", "request_text", "request_first", "request_second", "questions_title", "questions_text", "questions_button_text", "reviews_title", "reviews_button_text", "_locale", "_parent_id") SELECT "title", "text", "start_text", "button_text", "occasions_title", "amounts_title", "request_title", "request_text", "request_first", "request_second", "questions_title", "questions_text", "questions_button_text", "reviews_title", "reviews_button_text", 'nl'::"_locales", "id" FROM "pages_blocks_catering";
  INSERT INTO "pages_blocks_checkout_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_checkout";
  INSERT INTO "pages_blocks_company_details_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_company_details";
  INSERT INTO "pages_blocks_contact_questions_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "pages_blocks_contact_questions_items";
  INSERT INTO "pages_blocks_contact_locales" ("title", "text", "phone_text", "button_text", "options_title", "visit_title", "visit_text", "details_button_text", "form_title", "form_text", "questions_title", "questions_text", "questions_button_text", "_locale", "_parent_id") SELECT "title", "text", "phone_text", "button_text", "options_title", "visit_title", "visit_text", "details_button_text", "form_title", "form_text", "questions_title", "questions_text", "questions_button_text", 'nl'::"_locales", "id" FROM "pages_blocks_contact";
  INSERT INTO "pages_blocks_counter_items_locales" ("prefix", "suffix", "text", "_locale", "_parent_id") SELECT "prefix", "suffix", "text", 'nl'::"_locales", "id" FROM "pages_blocks_counter_items";
  INSERT INTO "pages_blocks_form_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_form";
  INSERT INTO "pages_blocks_google_map_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_google_map";
  INSERT INTO "pages_blocks_hero_header_compact_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "pages_blocks_hero_header_compact";
  INSERT INTO "pages_blocks_home_shop_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "pages_blocks_home_shop_facts";
  INSERT INTO "pages_blocks_home_catering_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "pages_blocks_home_catering_facts";
  INSERT INTO "pages_blocks_home_locales" ("title", "shop_text", "catering_title", "catering_text", "catering_button_text", "reviews_rating_text", "steps_title", "steps_first_title", "steps_first_text", "steps_second_title", "steps_second_text", "steps_third_title", "steps_third_text", "articles_title", "_locale", "_parent_id") SELECT "title", "shop_text", "catering_title", "catering_text", "catering_button_text", "reviews_rating_text", "steps_title", "steps_first_title", "steps_first_text", "steps_second_title", "steps_second_text", "steps_third_title", "steps_third_text", "articles_title", 'nl'::"_locales", "id" FROM "pages_blocks_home";
  INSERT INTO "pages_blocks_image_grid_items_locales" ("link_text", "_locale", "_parent_id") SELECT "link_text", 'nl'::"_locales", "id" FROM "pages_blocks_image_grid_items";
  INSERT INTO "pages_blocks_image_grid_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_image_grid";
  INSERT INTO "pages_blocks_knowledge_base_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "pages_blocks_knowledge_base";
  INSERT INTO "pages_blocks_latest_articles_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_latest_articles";
  INSERT INTO "pages_blocks_ordering_facts_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "pages_blocks_ordering_facts";
  INSERT INTO "pages_blocks_photo_gallery_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_photo_gallery";
  INSERT INTO "pages_blocks_product_overview_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_product_overview";
  INSERT INTO "pages_blocks_product_selection_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_product_selection";
  INSERT INTO "pages_blocks_shop_hero_buttons_locales" ("button_text", "_locale", "_parent_id") SELECT "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_shop_hero_buttons";
  INSERT INTO "pages_blocks_shop_hero_locales" ("eyebrow", "title", "text", "_locale", "_parent_id") SELECT "eyebrow", "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_shop_hero";
  INSERT INTO "pages_blocks_slider_quote_locales" ("title", "button_text", "_locale", "_parent_id") SELECT "title", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_slider_quote";
  INSERT INTO "pages_blocks_split_content_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "pages_blocks_split_content_facts";
  INSERT INTO "pages_blocks_split_content_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_split_content";
  INSERT INTO "pages_blocks_split_icon_parts_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "pages_blocks_split_icon_parts";
  INSERT INTO "pages_blocks_split_icon_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "pages_blocks_split_icon";
  INSERT INTO "pages_blocks_welcome_offer_benefits_locales" ("text", "_locale", "_parent_id") SELECT "text", 'nl'::"_locales", "id" FROM "pages_blocks_welcome_offer_benefits";
  INSERT INTO "pages_blocks_welcome_offer_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "pages_blocks_welcome_offer";
  INSERT INTO "pages_locales" ("title", "text", "meta_title", "meta_description", "_locale", "_parent_id") SELECT "title", "text", "meta_title", "meta_description", 'nl'::"_locales", "id" FROM "pages";
  INSERT INTO "_pages_v_blocks_accordion_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "_pages_v_blocks_accordion_items";
  INSERT INTO "_pages_v_blocks_accordion_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_accordion";
  INSERT INTO "_pages_v_blocks_account_dashboard_locales" ("heading", "intro", "_locale", "_parent_id") SELECT "heading", "intro", 'nl'::"_locales", "id" FROM "_pages_v_blocks_account_dashboard";
  INSERT INTO "_pages_v_blocks_bundle_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_bundle";
  INSERT INTO "_pages_v_blocks_cart_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_cart";
  INSERT INTO "_pages_v_blocks_catering_occasions_parts_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_catering_occasions_parts";
  INSERT INTO "_pages_v_blocks_catering_amounts_portions_locales" ("name", "advice", "_locale", "_parent_id") SELECT "name", "advice", 'nl'::"_locales", "id" FROM "_pages_v_blocks_catering_amounts_portions";
  INSERT INTO "_pages_v_blocks_catering_questions_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "_pages_v_blocks_catering_questions_items";
  INSERT INTO "_pages_v_blocks_catering_locales" ("title", "text", "start_text", "button_text", "occasions_title", "amounts_title", "request_title", "request_text", "request_first", "request_second", "questions_title", "questions_text", "questions_button_text", "reviews_title", "reviews_button_text", "_locale", "_parent_id") SELECT "title", "text", "start_text", "button_text", "occasions_title", "amounts_title", "request_title", "request_text", "request_first", "request_second", "questions_title", "questions_text", "questions_button_text", "reviews_title", "reviews_button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_catering";
  INSERT INTO "_pages_v_blocks_checkout_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_checkout";
  INSERT INTO "_pages_v_blocks_company_details_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_company_details";
  INSERT INTO "_pages_v_blocks_contact_questions_items_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "_pages_v_blocks_contact_questions_items";
  INSERT INTO "_pages_v_blocks_contact_locales" ("title", "text", "phone_text", "button_text", "options_title", "visit_title", "visit_text", "details_button_text", "form_title", "form_text", "questions_title", "questions_text", "questions_button_text", "_locale", "_parent_id") SELECT "title", "text", "phone_text", "button_text", "options_title", "visit_title", "visit_text", "details_button_text", "form_title", "form_text", "questions_title", "questions_text", "questions_button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_contact";
  INSERT INTO "_pages_v_blocks_counter_items_locales" ("prefix", "suffix", "text", "_locale", "_parent_id") SELECT "prefix", "suffix", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_counter_items";
  INSERT INTO "_pages_v_blocks_form_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_form";
  INSERT INTO "_pages_v_blocks_google_map_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_google_map";
  INSERT INTO "_pages_v_blocks_hero_header_compact_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_hero_header_compact";
  INSERT INTO "_pages_v_blocks_home_shop_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "_pages_v_blocks_home_shop_facts";
  INSERT INTO "_pages_v_blocks_home_catering_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "_pages_v_blocks_home_catering_facts";
  INSERT INTO "_pages_v_blocks_home_locales" ("title", "shop_text", "catering_title", "catering_text", "catering_button_text", "reviews_rating_text", "steps_title", "steps_first_title", "steps_first_text", "steps_second_title", "steps_second_text", "steps_third_title", "steps_third_text", "articles_title", "_locale", "_parent_id") SELECT "title", "shop_text", "catering_title", "catering_text", "catering_button_text", "reviews_rating_text", "steps_title", "steps_first_title", "steps_first_text", "steps_second_title", "steps_second_text", "steps_third_title", "steps_third_text", "articles_title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_home";
  INSERT INTO "_pages_v_blocks_image_grid_items_locales" ("link_text", "_locale", "_parent_id") SELECT "link_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_image_grid_items";
  INSERT INTO "_pages_v_blocks_image_grid_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_image_grid";
  INSERT INTO "_pages_v_blocks_knowledge_base_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_knowledge_base";
  INSERT INTO "_pages_v_blocks_latest_articles_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_latest_articles";
  INSERT INTO "_pages_v_blocks_ordering_facts_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_ordering_facts";
  INSERT INTO "_pages_v_blocks_photo_gallery_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_photo_gallery";
  INSERT INTO "_pages_v_blocks_product_overview_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_product_overview";
  INSERT INTO "_pages_v_blocks_product_selection_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_product_selection";
  INSERT INTO "_pages_v_blocks_shop_hero_buttons_locales" ("button_text", "_locale", "_parent_id") SELECT "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_shop_hero_buttons";
  INSERT INTO "_pages_v_blocks_shop_hero_locales" ("eyebrow", "title", "text", "_locale", "_parent_id") SELECT "eyebrow", "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_shop_hero";
  INSERT INTO "_pages_v_blocks_slider_quote_locales" ("title", "button_text", "_locale", "_parent_id") SELECT "title", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_slider_quote";
  INSERT INTO "_pages_v_blocks_split_content_facts_locales" ("label", "description", "_locale", "_parent_id") SELECT "label", "description", 'nl'::"_locales", "id" FROM "_pages_v_blocks_split_content_facts";
  INSERT INTO "_pages_v_blocks_split_content_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_split_content";
  INSERT INTO "_pages_v_blocks_split_icon_parts_locales" ("title", "text", "button_text", "_locale", "_parent_id") SELECT "title", "text", "button_text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_split_icon_parts";
  INSERT INTO "_pages_v_blocks_split_icon_locales" ("title", "_locale", "_parent_id") SELECT "title", 'nl'::"_locales", "id" FROM "_pages_v_blocks_split_icon";
  INSERT INTO "_pages_v_blocks_welcome_offer_benefits_locales" ("text", "_locale", "_parent_id") SELECT "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_welcome_offer_benefits";
  INSERT INTO "_pages_v_blocks_welcome_offer_locales" ("title", "text", "_locale", "_parent_id") SELECT "title", "text", 'nl'::"_locales", "id" FROM "_pages_v_blocks_welcome_offer";
  INSERT INTO "_pages_v_locales" ("version_title", "version_text", "version_meta_title", "version_meta_description", "_locale", "_parent_id") SELECT "version_title", "version_text", "version_meta_title", "version_meta_description", 'nl'::"_locales", "id" FROM "_pages_v";
  INSERT INTO "articles_locales" ("title", "summary", "text", "meta_title", "meta_description", "_locale", "_parent_id") SELECT "title", "summary", "text", "meta_title", "meta_description", 'nl'::"_locales", "id" FROM "articles";
  INSERT INTO "_articles_v_locales" ("version_title", "version_summary", "version_text", "version_meta_title", "version_meta_description", "_locale", "_parent_id") SELECT "version_title", "version_summary", "version_text", "version_meta_title", "version_meta_description", 'nl'::"_locales", "id" FROM "_articles_v";
  INSERT INTO "topics_locales" ("name", "meta_title", "meta_description", "_locale", "_parent_id") SELECT "name", "meta_title", "meta_description", 'nl'::"_locales", "id" FROM "topics";
  INSERT INTO "questions_locales" ("question", "answer", "_locale", "_parent_id") SELECT "question", "answer", 'nl'::"_locales", "id" FROM "questions";
  INSERT INTO "_questions_v_locales" ("version_question", "version_answer", "_locale", "_parent_id") SELECT "version_question", "version_answer", 'nl'::"_locales", "id" FROM "_questions_v";
  INSERT INTO "question_groups_locales" ("name", "_locale", "_parent_id") SELECT "name", 'nl'::"_locales", "id" FROM "question_groups";
  INSERT INTO "quotes_locales" ("role", "text", "_locale", "_parent_id") SELECT "role", "text", 'nl'::"_locales", "id" FROM "quotes";
  INSERT INTO "_quotes_v_locales" ("version_role", "version_text", "_locale", "_parent_id") SELECT "version_role", "version_text", 'nl'::"_locales", "id" FROM "_quotes_v";
  INSERT INTO "menus_items_children_locales" ("text", "_locale", "_parent_id") SELECT "text", 'nl'::"_locales", "id" FROM "menus_items_children";
  INSERT INTO "menus_items_locales" ("text", "overview_text", "_locale", "_parent_id") SELECT "text", "overview_text", 'nl'::"_locales", "id" FROM "menus_items";
  INSERT INTO "_menus_v_version_items_children_locales" ("text", "_locale", "_parent_id") SELECT "text", 'nl'::"_locales", "id" FROM "_menus_v_version_items_children";
  INSERT INTO "_menus_v_version_items_locales" ("text", "overview_text", "_locale", "_parent_id") SELECT "text", "overview_text", 'nl'::"_locales", "id" FROM "_menus_v_version_items";
  INSERT INTO "media_locales" ("alternative_text", "_locale", "_parent_id") SELECT "alternative_text", 'nl'::"_locales", "id" FROM "media";
  INSERT INTO "error_pages_locales" ("not_found_title", "not_found_text", "_locale", "_parent_id") SELECT "not_found_title", "not_found_text", 'nl'::"_locales", "id" FROM "error_pages";
  INSERT INTO "_error_pages_v_locales" ("version_not_found_title", "version_not_found_text", "_locale", "_parent_id") SELECT "version_not_found_title", "version_not_found_text", 'nl'::"_locales", "id" FROM "_error_pages_v";
  INSERT INTO "footer_locales" ("newsletter_title", "newsletter_text", "_locale", "_parent_id") SELECT "newsletter_title", "newsletter_text", 'nl'::"_locales", "id" FROM "footer";
  INSERT INTO "_footer_v_locales" ("version_newsletter_title", "version_newsletter_text", "_locale", "_parent_id") SELECT "version_newsletter_title", "version_newsletter_text", 'nl'::"_locales", "id" FROM "_footer_v";
  INSERT INTO "packages_page_locales" ("title", "text", "question", "google_text", "_locale", "_parent_id") SELECT "title", "text", "question", "google_text", 'nl'::"_locales", "id" FROM "packages_page";
  INSERT INTO "_packages_page_v_locales" ("version_title", "version_text", "version_question", "version_google_text", "_locale", "_parent_id") SELECT "version_title", "version_text", "version_question", "version_google_text", 'nl'::"_locales", "id" FROM "_packages_page_v";
  ALTER TABLE "pages_blocks_accordion_items" DROP COLUMN "question";
  ALTER TABLE "pages_blocks_accordion_items" DROP COLUMN "answer";
  ALTER TABLE "pages_blocks_accordion" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_accordion" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_accordion" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_account_dashboard" DROP COLUMN "heading";
  ALTER TABLE "pages_blocks_account_dashboard" DROP COLUMN "intro";
  ALTER TABLE "pages_blocks_bundle" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_cart" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_cart" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_catering_occasions_parts" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_catering_occasions_parts" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_catering_occasions_parts" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_catering_amounts_portions" DROP COLUMN "name";
  ALTER TABLE "pages_blocks_catering_amounts_portions" DROP COLUMN "advice";
  ALTER TABLE "pages_blocks_catering_questions_items" DROP COLUMN "question";
  ALTER TABLE "pages_blocks_catering_questions_items" DROP COLUMN "answer";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "start_text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "occasions_title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "amounts_title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "request_title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "request_text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "request_first";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "request_second";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "questions_title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "questions_text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "questions_button_text";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "reviews_title";
  ALTER TABLE "pages_blocks_catering" DROP COLUMN "reviews_button_text";
  ALTER TABLE "pages_blocks_checkout" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_checkout" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_company_details" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_company_details" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_company_details" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_contact_questions_items" DROP COLUMN "question";
  ALTER TABLE "pages_blocks_contact_questions_items" DROP COLUMN "answer";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "phone_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "options_title";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "visit_title";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "visit_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "details_button_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "form_title";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "form_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "questions_title";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "questions_text";
  ALTER TABLE "pages_blocks_contact" DROP COLUMN "questions_button_text";
  ALTER TABLE "pages_blocks_counter_items" DROP COLUMN "prefix";
  ALTER TABLE "pages_blocks_counter_items" DROP COLUMN "suffix";
  ALTER TABLE "pages_blocks_counter_items" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_form" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_form" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_google_map" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_google_map" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_hero_header_compact" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "label";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "description";
  ALTER TABLE "pages_blocks_home_catering_facts" DROP COLUMN "label";
  ALTER TABLE "pages_blocks_home_catering_facts" DROP COLUMN "description";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "shop_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "catering_title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "catering_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "catering_button_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "reviews_rating_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_first_title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_first_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_second_title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_second_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_third_title";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "steps_third_text";
  ALTER TABLE "pages_blocks_home" DROP COLUMN "articles_title";
  ALTER TABLE "pages_blocks_image_grid_items" DROP COLUMN "link_text";
  ALTER TABLE "pages_blocks_image_grid" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_image_grid" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_knowledge_base" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_latest_articles" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_latest_articles" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_latest_articles" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_ordering_facts" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_photo_gallery" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_photo_gallery" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_product_overview" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_product_overview" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_product_selection" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_product_selection" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_product_selection" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_shop_hero_buttons" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_shop_hero" DROP COLUMN "eyebrow";
  ALTER TABLE "pages_blocks_shop_hero" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_shop_hero" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_slider_quote" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_slider_quote" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_split_content_facts" DROP COLUMN "label";
  ALTER TABLE "pages_blocks_split_content_facts" DROP COLUMN "description";
  ALTER TABLE "pages_blocks_split_content" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_split_content" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_split_content" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_split_icon_parts" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_split_icon_parts" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_split_icon_parts" DROP COLUMN "button_text";
  ALTER TABLE "pages_blocks_split_icon" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_welcome_offer_benefits" DROP COLUMN "text";
  ALTER TABLE "pages_blocks_welcome_offer" DROP COLUMN "title";
  ALTER TABLE "pages_blocks_welcome_offer" DROP COLUMN "text";
  ALTER TABLE "pages" DROP COLUMN "title";
  ALTER TABLE "pages" DROP COLUMN "text";
  ALTER TABLE "pages" DROP COLUMN "meta_title";
  ALTER TABLE "pages" DROP COLUMN "meta_description";
  ALTER TABLE "_pages_v_blocks_accordion_items" DROP COLUMN "question";
  ALTER TABLE "_pages_v_blocks_accordion_items" DROP COLUMN "answer";
  ALTER TABLE "_pages_v_blocks_accordion" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_accordion" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_accordion" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_account_dashboard" DROP COLUMN "heading";
  ALTER TABLE "_pages_v_blocks_account_dashboard" DROP COLUMN "intro";
  ALTER TABLE "_pages_v_blocks_bundle" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_cart" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_cart" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions" DROP COLUMN "name";
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions" DROP COLUMN "advice";
  ALTER TABLE "_pages_v_blocks_catering_questions_items" DROP COLUMN "question";
  ALTER TABLE "_pages_v_blocks_catering_questions_items" DROP COLUMN "answer";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "start_text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "occasions_title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "amounts_title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "request_title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "request_text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "request_first";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "request_second";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "questions_title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "questions_text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "questions_button_text";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "reviews_title";
  ALTER TABLE "_pages_v_blocks_catering" DROP COLUMN "reviews_button_text";
  ALTER TABLE "_pages_v_blocks_checkout" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_checkout" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_company_details" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_company_details" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_company_details" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_contact_questions_items" DROP COLUMN "question";
  ALTER TABLE "_pages_v_blocks_contact_questions_items" DROP COLUMN "answer";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "phone_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "options_title";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "visit_title";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "visit_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "details_button_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "form_title";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "form_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "questions_title";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "questions_text";
  ALTER TABLE "_pages_v_blocks_contact" DROP COLUMN "questions_button_text";
  ALTER TABLE "_pages_v_blocks_counter_items" DROP COLUMN "prefix";
  ALTER TABLE "_pages_v_blocks_counter_items" DROP COLUMN "suffix";
  ALTER TABLE "_pages_v_blocks_counter_items" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_form" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_form" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_google_map" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_google_map" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_hero_header_compact" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "label";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "description";
  ALTER TABLE "_pages_v_blocks_home_catering_facts" DROP COLUMN "label";
  ALTER TABLE "_pages_v_blocks_home_catering_facts" DROP COLUMN "description";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "shop_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "catering_title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "catering_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "catering_button_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "reviews_rating_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_first_title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_first_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_second_title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_second_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_third_title";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "steps_third_text";
  ALTER TABLE "_pages_v_blocks_home" DROP COLUMN "articles_title";
  ALTER TABLE "_pages_v_blocks_image_grid_items" DROP COLUMN "link_text";
  ALTER TABLE "_pages_v_blocks_image_grid" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_image_grid" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_knowledge_base" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_latest_articles" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_latest_articles" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_latest_articles" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_ordering_facts" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_photo_gallery" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_photo_gallery" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_product_overview" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_product_overview" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_product_selection" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_product_selection" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_product_selection" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_shop_hero" DROP COLUMN "eyebrow";
  ALTER TABLE "_pages_v_blocks_shop_hero" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_shop_hero" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_slider_quote" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_slider_quote" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_split_content_facts" DROP COLUMN "label";
  ALTER TABLE "_pages_v_blocks_split_content_facts" DROP COLUMN "description";
  ALTER TABLE "_pages_v_blocks_split_content" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_split_content" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_split_content" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_split_icon_parts" DROP COLUMN "button_text";
  ALTER TABLE "_pages_v_blocks_split_icon" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_welcome_offer_benefits" DROP COLUMN "text";
  ALTER TABLE "_pages_v_blocks_welcome_offer" DROP COLUMN "title";
  ALTER TABLE "_pages_v_blocks_welcome_offer" DROP COLUMN "text";
  ALTER TABLE "_pages_v" DROP COLUMN "version_title";
  ALTER TABLE "_pages_v" DROP COLUMN "version_text";
  ALTER TABLE "_pages_v" DROP COLUMN "version_meta_title";
  ALTER TABLE "_pages_v" DROP COLUMN "version_meta_description";
  ALTER TABLE "articles" DROP COLUMN "title";
  ALTER TABLE "articles" DROP COLUMN "summary";
  ALTER TABLE "articles" DROP COLUMN "text";
  ALTER TABLE "articles" DROP COLUMN "meta_title";
  ALTER TABLE "articles" DROP COLUMN "meta_description";
  ALTER TABLE "_articles_v" DROP COLUMN "version_title";
  ALTER TABLE "_articles_v" DROP COLUMN "version_summary";
  ALTER TABLE "_articles_v" DROP COLUMN "version_text";
  ALTER TABLE "_articles_v" DROP COLUMN "version_meta_title";
  ALTER TABLE "_articles_v" DROP COLUMN "version_meta_description";
  ALTER TABLE "topics" DROP COLUMN "name";
  ALTER TABLE "topics" DROP COLUMN "meta_title";
  ALTER TABLE "topics" DROP COLUMN "meta_description";
  ALTER TABLE "questions" DROP COLUMN "question";
  ALTER TABLE "questions" DROP COLUMN "answer";
  ALTER TABLE "_questions_v" DROP COLUMN "version_question";
  ALTER TABLE "_questions_v" DROP COLUMN "version_answer";
  ALTER TABLE "question_groups" DROP COLUMN "name";
  ALTER TABLE "quotes" DROP COLUMN "role";
  ALTER TABLE "quotes" DROP COLUMN "text";
  ALTER TABLE "_quotes_v" DROP COLUMN "version_role";
  ALTER TABLE "_quotes_v" DROP COLUMN "version_text";
  ALTER TABLE "menus_items_children" DROP COLUMN "text";
  ALTER TABLE "menus_items" DROP COLUMN "text";
  ALTER TABLE "menus_items" DROP COLUMN "overview_text";
  ALTER TABLE "_menus_v_version_items_children" DROP COLUMN "text";
  ALTER TABLE "_menus_v_version_items" DROP COLUMN "text";
  ALTER TABLE "_menus_v_version_items" DROP COLUMN "overview_text";
  ALTER TABLE "media" DROP COLUMN "alternative_text";
  ALTER TABLE "error_pages" DROP COLUMN "not_found_title";
  ALTER TABLE "error_pages" DROP COLUMN "not_found_text";
  ALTER TABLE "_error_pages_v" DROP COLUMN "version_not_found_title";
  ALTER TABLE "_error_pages_v" DROP COLUMN "version_not_found_text";
  ALTER TABLE "footer" DROP COLUMN "newsletter_title";
  ALTER TABLE "footer" DROP COLUMN "newsletter_text";
  ALTER TABLE "_footer_v" DROP COLUMN "version_newsletter_title";
  ALTER TABLE "_footer_v" DROP COLUMN "version_newsletter_text";
  ALTER TABLE "packages_page" DROP COLUMN "title";
  ALTER TABLE "packages_page" DROP COLUMN "text";
  ALTER TABLE "packages_page" DROP COLUMN "question";
  ALTER TABLE "packages_page" DROP COLUMN "google_text";
  ALTER TABLE "_packages_page_v" DROP COLUMN "version_title";
  ALTER TABLE "_packages_page_v" DROP COLUMN "version_text";
  ALTER TABLE "_packages_page_v" DROP COLUMN "version_question";
  ALTER TABLE "_packages_page_v" DROP COLUMN "version_google_text";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_accordion_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_accordion_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_account_dashboard_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_bundle_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_cart_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catering_occasions_parts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catering_amounts_portions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catering_questions_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_catering_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_checkout_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_company_details_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_contact_questions_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_contact_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_counter_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_form_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_google_map_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_hero_header_compact_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_home_shop_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_home_catering_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_home_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_image_grid_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_image_grid_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_knowledge_base_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_latest_articles_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_ordering_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_photo_gallery_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_product_overview_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_product_selection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_shop_hero_buttons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_shop_hero_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_slider_quote_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_split_content_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_split_content_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_split_icon_parts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_split_icon_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_welcome_offer_benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_blocks_welcome_offer_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_accordion_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_accordion_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_account_dashboard_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_bundle_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_cart_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catering_questions_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_catering_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_checkout_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_company_details_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_contact_questions_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_contact_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_counter_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_form_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_google_map_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_hero_header_compact_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_home_shop_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_home_catering_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_home_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_image_grid_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_image_grid_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_knowledge_base_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_latest_articles_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_ordering_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_photo_gallery_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_product_overview_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_product_selection_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_shop_hero_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_slider_quote_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_split_content_facts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_split_content_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_split_icon_parts_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_split_icon_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_welcome_offer_benefits_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_blocks_welcome_offer_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "articles_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_articles_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "topics_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "questions_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_questions_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "question_groups_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "quotes_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_quotes_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "menus_items_children_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "menus_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_menus_v_version_items_children_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_menus_v_version_items_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "media_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "error_pages_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_error_pages_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "footer_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_footer_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "packages_page_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_packages_page_v_locales" DISABLE ROW LEVEL SECURITY;
  DROP INDEX "_pages_v_snapshot_idx";
  DROP INDEX "_pages_v_published_locale_idx";
  DROP INDEX "_articles_v_snapshot_idx";
  DROP INDEX "_articles_v_published_locale_idx";
  DROP INDEX "_questions_v_snapshot_idx";
  DROP INDEX "_questions_v_published_locale_idx";
  DROP INDEX "_quotes_v_snapshot_idx";
  DROP INDEX "_quotes_v_published_locale_idx";
  DROP INDEX "_logos_v_snapshot_idx";
  DROP INDEX "_logos_v_published_locale_idx";
  DROP INDEX "_menus_v_snapshot_idx";
  DROP INDEX "_menus_v_published_locale_idx";
  DROP INDEX "_menu_designs_v_snapshot_idx";
  DROP INDEX "_menu_designs_v_published_locale_idx";
  DROP INDEX "_footer_v_snapshot_idx";
  DROP INDEX "_footer_v_published_locale_idx";
  ALTER TABLE "pages_blocks_accordion_items" ADD COLUMN "question" varchar;
  ALTER TABLE "pages_blocks_accordion_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "pages_blocks_accordion" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_accordion" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_accordion" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_account_dashboard" ADD COLUMN "heading" varchar;
  ALTER TABLE "pages_blocks_account_dashboard" ADD COLUMN "intro" varchar;
  ALTER TABLE "pages_blocks_bundle" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_cart" ADD COLUMN "title" varchar DEFAULT 'Winkelmandje';
  ALTER TABLE "pages_blocks_cart" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD COLUMN "text" jsonb;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_catering_amounts_portions" ADD COLUMN "name" varchar;
  ALTER TABLE "pages_blocks_catering_amounts_portions" ADD COLUMN "advice" varchar;
  ALTER TABLE "pages_blocks_catering_questions_items" ADD COLUMN "question" varchar;
  ALTER TABLE "pages_blocks_catering_questions_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "start_text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "occasions_title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "amounts_title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "request_title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "request_text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "request_first" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "request_second" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "questions_title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "questions_text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "questions_button_text" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "reviews_title" varchar;
  ALTER TABLE "pages_blocks_catering" ADD COLUMN "reviews_button_text" varchar;
  ALTER TABLE "pages_blocks_checkout" ADD COLUMN "title" varchar DEFAULT 'Afrekenen';
  ALTER TABLE "pages_blocks_checkout" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_company_details" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_company_details" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_company_details" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_contact_questions_items" ADD COLUMN "question" varchar;
  ALTER TABLE "pages_blocks_contact_questions_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "phone_text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "options_title" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "visit_title" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "visit_text" jsonb;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "details_button_text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "form_title" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "form_text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "questions_title" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "questions_text" varchar;
  ALTER TABLE "pages_blocks_contact" ADD COLUMN "questions_button_text" varchar;
  ALTER TABLE "pages_blocks_counter_items" ADD COLUMN "prefix" varchar;
  ALTER TABLE "pages_blocks_counter_items" ADD COLUMN "suffix" varchar;
  ALTER TABLE "pages_blocks_counter_items" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_form" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_form" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_google_map" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_google_map" ADD COLUMN "text" jsonb;
  ALTER TABLE "pages_blocks_hero_header_compact" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "pages_blocks_home_catering_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "pages_blocks_home_catering_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "shop_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "catering_title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "catering_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "catering_button_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "reviews_rating_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_first_title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_first_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_second_title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_second_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_third_title" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "steps_third_text" varchar;
  ALTER TABLE "pages_blocks_home" ADD COLUMN "articles_title" varchar DEFAULT 'Uit de kennisbank';
  ALTER TABLE "pages_blocks_image_grid_items" ADD COLUMN "link_text" varchar;
  ALTER TABLE "pages_blocks_image_grid" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_image_grid" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_knowledge_base" ADD COLUMN "title" varchar DEFAULT 'Alle artikelen';
  ALTER TABLE "pages_blocks_latest_articles" ADD COLUMN "title" varchar DEFAULT 'Uit de kennisbank';
  ALTER TABLE "pages_blocks_latest_articles" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_latest_articles" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_ordering_facts" ADD COLUMN "title" varchar DEFAULT 'Praktische informatie';
  ALTER TABLE "pages_blocks_photo_gallery" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_photo_gallery" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_product_overview" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_product_overview" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_product_selection" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_product_selection" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_product_selection" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_shop_hero" ADD COLUMN "eyebrow" varchar;
  ALTER TABLE "pages_blocks_shop_hero" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_shop_hero" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_slider_quote" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_slider_quote" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_split_content_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "pages_blocks_split_content_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "pages_blocks_split_content" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_split_content" ADD COLUMN "text" jsonb;
  ALTER TABLE "pages_blocks_split_content" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD COLUMN "text" jsonb;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD COLUMN "button_text" varchar;
  ALTER TABLE "pages_blocks_split_icon" ADD COLUMN "title" varchar;
  ALTER TABLE "pages_blocks_welcome_offer_benefits" ADD COLUMN "text" varchar;
  ALTER TABLE "pages_blocks_welcome_offer" ADD COLUMN "title" varchar DEFAULT 'Welkom bij Mino';
  ALTER TABLE "pages_blocks_welcome_offer" ADD COLUMN "text" varchar;
  ALTER TABLE "pages" ADD COLUMN "title" varchar;
  ALTER TABLE "pages" ADD COLUMN "text" jsonb;
  ALTER TABLE "pages" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "pages" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "_pages_v_blocks_accordion_items" ADD COLUMN "question" varchar;
  ALTER TABLE "_pages_v_blocks_accordion_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "_pages_v_blocks_accordion" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_accordion" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_accordion" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_account_dashboard" ADD COLUMN "heading" varchar;
  ALTER TABLE "_pages_v_blocks_account_dashboard" ADD COLUMN "intro" varchar;
  ALTER TABLE "_pages_v_blocks_bundle" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_cart" ADD COLUMN "title" varchar DEFAULT 'Winkelmandje';
  ALTER TABLE "_pages_v_blocks_cart" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD COLUMN "text" jsonb;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions" ADD COLUMN "name" varchar;
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions" ADD COLUMN "advice" varchar;
  ALTER TABLE "_pages_v_blocks_catering_questions_items" ADD COLUMN "question" varchar;
  ALTER TABLE "_pages_v_blocks_catering_questions_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "start_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "occasions_title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "amounts_title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "request_title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "request_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "request_first" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "request_second" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "questions_title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "questions_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "questions_button_text" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "reviews_title" varchar;
  ALTER TABLE "_pages_v_blocks_catering" ADD COLUMN "reviews_button_text" varchar;
  ALTER TABLE "_pages_v_blocks_checkout" ADD COLUMN "title" varchar DEFAULT 'Afrekenen';
  ALTER TABLE "_pages_v_blocks_checkout" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_company_details" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_company_details" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_company_details" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact_questions_items" ADD COLUMN "question" varchar;
  ALTER TABLE "_pages_v_blocks_contact_questions_items" ADD COLUMN "answer" jsonb;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "phone_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "options_title" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "visit_title" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "visit_text" jsonb;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "details_button_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "form_title" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "form_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "questions_title" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "questions_text" varchar;
  ALTER TABLE "_pages_v_blocks_contact" ADD COLUMN "questions_button_text" varchar;
  ALTER TABLE "_pages_v_blocks_counter_items" ADD COLUMN "prefix" varchar;
  ALTER TABLE "_pages_v_blocks_counter_items" ADD COLUMN "suffix" varchar;
  ALTER TABLE "_pages_v_blocks_counter_items" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_form" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_form" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_google_map" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_google_map" ADD COLUMN "text" jsonb;
  ALTER TABLE "_pages_v_blocks_hero_header_compact" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "_pages_v_blocks_home_catering_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "_pages_v_blocks_home_catering_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "shop_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "catering_title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "catering_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "catering_button_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "reviews_rating_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_first_title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_first_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_second_title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_second_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_third_title" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "steps_third_text" varchar;
  ALTER TABLE "_pages_v_blocks_home" ADD COLUMN "articles_title" varchar DEFAULT 'Uit de kennisbank';
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD COLUMN "link_text" varchar;
  ALTER TABLE "_pages_v_blocks_image_grid" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_image_grid" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_knowledge_base" ADD COLUMN "title" varchar DEFAULT 'Alle artikelen';
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD COLUMN "title" varchar DEFAULT 'Uit de kennisbank';
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_ordering_facts" ADD COLUMN "title" varchar DEFAULT 'Praktische informatie';
  ALTER TABLE "_pages_v_blocks_photo_gallery" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_photo_gallery" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_product_overview" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_product_overview" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_shop_hero" ADD COLUMN "eyebrow" varchar;
  ALTER TABLE "_pages_v_blocks_shop_hero" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_shop_hero" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_split_content_facts" ADD COLUMN "label" varchar;
  ALTER TABLE "_pages_v_blocks_split_content_facts" ADD COLUMN "description" varchar;
  ALTER TABLE "_pages_v_blocks_split_content" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_split_content" ADD COLUMN "text" jsonb;
  ALTER TABLE "_pages_v_blocks_split_content" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD COLUMN "text" jsonb;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD COLUMN "button_text" varchar;
  ALTER TABLE "_pages_v_blocks_split_icon" ADD COLUMN "title" varchar;
  ALTER TABLE "_pages_v_blocks_welcome_offer_benefits" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v_blocks_welcome_offer" ADD COLUMN "title" varchar DEFAULT 'Welkom bij Mino';
  ALTER TABLE "_pages_v_blocks_welcome_offer" ADD COLUMN "text" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_title" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_text" jsonb;
  ALTER TABLE "_pages_v" ADD COLUMN "version_meta_title" varchar;
  ALTER TABLE "_pages_v" ADD COLUMN "version_meta_description" varchar;
  ALTER TABLE "articles" ADD COLUMN "title" varchar;
  ALTER TABLE "articles" ADD COLUMN "summary" varchar;
  ALTER TABLE "articles" ADD COLUMN "text" jsonb;
  ALTER TABLE "articles" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "articles" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_title" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_summary" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_text" jsonb;
  ALTER TABLE "_articles_v" ADD COLUMN "version_meta_title" varchar;
  ALTER TABLE "_articles_v" ADD COLUMN "version_meta_description" varchar;
  ALTER TABLE "topics" ADD COLUMN "name" varchar;
  ALTER TABLE "topics" ADD COLUMN "meta_title" varchar;
  ALTER TABLE "topics" ADD COLUMN "meta_description" varchar;
  ALTER TABLE "questions" ADD COLUMN "question" varchar;
  ALTER TABLE "questions" ADD COLUMN "answer" jsonb;
  ALTER TABLE "_questions_v" ADD COLUMN "version_question" varchar;
  ALTER TABLE "_questions_v" ADD COLUMN "version_answer" jsonb;
  ALTER TABLE "question_groups" ADD COLUMN "name" varchar;
  ALTER TABLE "quotes" ADD COLUMN "role" varchar;
  ALTER TABLE "quotes" ADD COLUMN "text" varchar;
  ALTER TABLE "_quotes_v" ADD COLUMN "version_role" varchar;
  ALTER TABLE "_quotes_v" ADD COLUMN "version_text" varchar;
  ALTER TABLE "menus_items_children" ADD COLUMN "text" varchar;
  ALTER TABLE "menus_items" ADD COLUMN "text" varchar;
  ALTER TABLE "menus_items" ADD COLUMN "overview_text" varchar;
  ALTER TABLE "_menus_v_version_items_children" ADD COLUMN "text" varchar;
  ALTER TABLE "_menus_v_version_items" ADD COLUMN "text" varchar;
  ALTER TABLE "_menus_v_version_items" ADD COLUMN "overview_text" varchar;
  ALTER TABLE "media" ADD COLUMN "alternative_text" varchar;
  ALTER TABLE "error_pages" ADD COLUMN "not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL;
  ALTER TABLE "error_pages" ADD COLUMN "not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL;
  ALTER TABLE "_error_pages_v" ADD COLUMN "version_not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL;
  ALTER TABLE "_error_pages_v" ADD COLUMN "version_not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL;
  ALTER TABLE "footer" ADD COLUMN "newsletter_title" varchar;
  ALTER TABLE "footer" ADD COLUMN "newsletter_text" varchar;
  ALTER TABLE "_footer_v" ADD COLUMN "version_newsletter_title" varchar;
  ALTER TABLE "_footer_v" ADD COLUMN "version_newsletter_text" varchar;
  ALTER TABLE "packages_page" ADD COLUMN "title" varchar DEFAULT 'Pakketten en maaltijddeals';
  ALTER TABLE "packages_page" ADD COLUMN "text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].';
  ALTER TABLE "packages_page" ADD COLUMN "question" varchar DEFAULT 'Waar heb je trek in?';
  ALTER TABLE "packages_page" ADD COLUMN "google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].';
  ALTER TABLE "_packages_page_v" ADD COLUMN "version_title" varchar DEFAULT 'Pakketten en maaltijddeals';
  ALTER TABLE "_packages_page_v" ADD COLUMN "version_text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].';
  ALTER TABLE "_packages_page_v" ADD COLUMN "version_question" varchar DEFAULT 'Waar heb je trek in?';
  ALTER TABLE "_packages_page_v" ADD COLUMN "version_google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].';
  UPDATE "pages_blocks_accordion_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "pages_blocks_accordion_items_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_accordion_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_accordion" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_accordion_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_accordion"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_account_dashboard" SET "heading" = "words"."heading", "intro" = "words"."intro" FROM "pages_blocks_account_dashboard_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_account_dashboard"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_bundle" SET "title" = "words"."title" FROM "pages_blocks_bundle_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_bundle"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_cart" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_cart_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_cart"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_catering_occasions_parts" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_catering_occasions_parts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_catering_occasions_parts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_catering_amounts_portions" SET "name" = "words"."name", "advice" = "words"."advice" FROM "pages_blocks_catering_amounts_portions_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_catering_amounts_portions"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_catering_questions_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "pages_blocks_catering_questions_items_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_catering_questions_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_catering" SET "title" = "words"."title", "text" = "words"."text", "start_text" = "words"."start_text", "button_text" = "words"."button_text", "occasions_title" = "words"."occasions_title", "amounts_title" = "words"."amounts_title", "request_title" = "words"."request_title", "request_text" = "words"."request_text", "request_first" = "words"."request_first", "request_second" = "words"."request_second", "questions_title" = "words"."questions_title", "questions_text" = "words"."questions_text", "questions_button_text" = "words"."questions_button_text", "reviews_title" = "words"."reviews_title", "reviews_button_text" = "words"."reviews_button_text" FROM "pages_blocks_catering_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_catering"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_checkout" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_checkout_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_checkout"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_company_details" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_company_details_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_company_details"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_contact_questions_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "pages_blocks_contact_questions_items_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_contact_questions_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_contact" SET "title" = "words"."title", "text" = "words"."text", "phone_text" = "words"."phone_text", "button_text" = "words"."button_text", "options_title" = "words"."options_title", "visit_title" = "words"."visit_title", "visit_text" = "words"."visit_text", "details_button_text" = "words"."details_button_text", "form_title" = "words"."form_title", "form_text" = "words"."form_text", "questions_title" = "words"."questions_title", "questions_text" = "words"."questions_text", "questions_button_text" = "words"."questions_button_text" FROM "pages_blocks_contact_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_contact"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_counter_items" SET "prefix" = "words"."prefix", "suffix" = "words"."suffix", "text" = "words"."text" FROM "pages_blocks_counter_items_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_counter_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_form" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_form_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_form"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_google_map" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_google_map_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_google_map"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_hero_header_compact" SET "title" = "words"."title" FROM "pages_blocks_hero_header_compact_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_hero_header_compact"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_home_shop_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "pages_blocks_home_shop_facts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_home_shop_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_home_catering_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "pages_blocks_home_catering_facts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_home_catering_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_home" SET "title" = "words"."title", "shop_text" = "words"."shop_text", "catering_title" = "words"."catering_title", "catering_text" = "words"."catering_text", "catering_button_text" = "words"."catering_button_text", "reviews_rating_text" = "words"."reviews_rating_text", "steps_title" = "words"."steps_title", "steps_first_title" = "words"."steps_first_title", "steps_first_text" = "words"."steps_first_text", "steps_second_title" = "words"."steps_second_title", "steps_second_text" = "words"."steps_second_text", "steps_third_title" = "words"."steps_third_title", "steps_third_text" = "words"."steps_third_text", "articles_title" = "words"."articles_title" FROM "pages_blocks_home_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_home"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_image_grid_items" SET "link_text" = "words"."link_text" FROM "pages_blocks_image_grid_items_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_image_grid_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_image_grid" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_image_grid_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_image_grid"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_knowledge_base" SET "title" = "words"."title" FROM "pages_blocks_knowledge_base_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_knowledge_base"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_latest_articles" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_latest_articles_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_latest_articles"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_ordering_facts" SET "title" = "words"."title" FROM "pages_blocks_ordering_facts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_ordering_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_photo_gallery" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_photo_gallery_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_photo_gallery"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_product_overview" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_product_overview_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_product_overview"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_product_selection" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_product_selection_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_product_selection"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_shop_hero_buttons" SET "button_text" = "words"."button_text" FROM "pages_blocks_shop_hero_buttons_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_shop_hero_buttons"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_shop_hero" SET "eyebrow" = "words"."eyebrow", "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_shop_hero_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_shop_hero"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_slider_quote" SET "title" = "words"."title", "button_text" = "words"."button_text" FROM "pages_blocks_slider_quote_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_slider_quote"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_split_content_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "pages_blocks_split_content_facts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_split_content_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_split_content" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_split_content_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_split_content"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_split_icon_parts" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "pages_blocks_split_icon_parts_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_split_icon_parts"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_split_icon" SET "title" = "words"."title" FROM "pages_blocks_split_icon_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_split_icon"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_welcome_offer_benefits" SET "text" = "words"."text" FROM "pages_blocks_welcome_offer_benefits_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_welcome_offer_benefits"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages_blocks_welcome_offer" SET "title" = "words"."title", "text" = "words"."text" FROM "pages_blocks_welcome_offer_locales" "words" WHERE "words"."_parent_id" = "pages_blocks_welcome_offer"."id" AND "words"."_locale" = 'nl';
  UPDATE "pages" SET "title" = "words"."title", "text" = "words"."text", "meta_title" = "words"."meta_title", "meta_description" = "words"."meta_description" FROM "pages_locales" "words" WHERE "words"."_parent_id" = "pages"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_accordion_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "_pages_v_blocks_accordion_items_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_accordion_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_accordion" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_accordion_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_accordion"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_account_dashboard" SET "heading" = "words"."heading", "intro" = "words"."intro" FROM "_pages_v_blocks_account_dashboard_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_account_dashboard"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_bundle" SET "title" = "words"."title" FROM "_pages_v_blocks_bundle_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_bundle"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_cart" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_cart_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_cart"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_catering_occasions_parts" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_catering_occasions_parts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_catering_occasions_parts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_catering_amounts_portions" SET "name" = "words"."name", "advice" = "words"."advice" FROM "_pages_v_blocks_catering_amounts_portions_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_catering_amounts_portions"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_catering_questions_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "_pages_v_blocks_catering_questions_items_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_catering_questions_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_catering" SET "title" = "words"."title", "text" = "words"."text", "start_text" = "words"."start_text", "button_text" = "words"."button_text", "occasions_title" = "words"."occasions_title", "amounts_title" = "words"."amounts_title", "request_title" = "words"."request_title", "request_text" = "words"."request_text", "request_first" = "words"."request_first", "request_second" = "words"."request_second", "questions_title" = "words"."questions_title", "questions_text" = "words"."questions_text", "questions_button_text" = "words"."questions_button_text", "reviews_title" = "words"."reviews_title", "reviews_button_text" = "words"."reviews_button_text" FROM "_pages_v_blocks_catering_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_catering"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_checkout" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_checkout_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_checkout"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_company_details" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_company_details_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_company_details"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_contact_questions_items" SET "question" = "words"."question", "answer" = "words"."answer" FROM "_pages_v_blocks_contact_questions_items_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_contact_questions_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_contact" SET "title" = "words"."title", "text" = "words"."text", "phone_text" = "words"."phone_text", "button_text" = "words"."button_text", "options_title" = "words"."options_title", "visit_title" = "words"."visit_title", "visit_text" = "words"."visit_text", "details_button_text" = "words"."details_button_text", "form_title" = "words"."form_title", "form_text" = "words"."form_text", "questions_title" = "words"."questions_title", "questions_text" = "words"."questions_text", "questions_button_text" = "words"."questions_button_text" FROM "_pages_v_blocks_contact_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_contact"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_counter_items" SET "prefix" = "words"."prefix", "suffix" = "words"."suffix", "text" = "words"."text" FROM "_pages_v_blocks_counter_items_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_counter_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_form" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_form_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_form"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_google_map" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_google_map_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_google_map"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_hero_header_compact" SET "title" = "words"."title" FROM "_pages_v_blocks_hero_header_compact_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_hero_header_compact"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_home_shop_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "_pages_v_blocks_home_shop_facts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_home_shop_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_home_catering_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "_pages_v_blocks_home_catering_facts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_home_catering_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_home" SET "title" = "words"."title", "shop_text" = "words"."shop_text", "catering_title" = "words"."catering_title", "catering_text" = "words"."catering_text", "catering_button_text" = "words"."catering_button_text", "reviews_rating_text" = "words"."reviews_rating_text", "steps_title" = "words"."steps_title", "steps_first_title" = "words"."steps_first_title", "steps_first_text" = "words"."steps_first_text", "steps_second_title" = "words"."steps_second_title", "steps_second_text" = "words"."steps_second_text", "steps_third_title" = "words"."steps_third_title", "steps_third_text" = "words"."steps_third_text", "articles_title" = "words"."articles_title" FROM "_pages_v_blocks_home_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_home"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_image_grid_items" SET "link_text" = "words"."link_text" FROM "_pages_v_blocks_image_grid_items_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_image_grid_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_image_grid" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_image_grid_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_image_grid"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_knowledge_base" SET "title" = "words"."title" FROM "_pages_v_blocks_knowledge_base_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_knowledge_base"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_latest_articles" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_latest_articles_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_latest_articles"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_ordering_facts" SET "title" = "words"."title" FROM "_pages_v_blocks_ordering_facts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_ordering_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_photo_gallery" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_photo_gallery_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_photo_gallery"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_product_overview" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_product_overview_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_product_overview"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_product_selection" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_product_selection_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_product_selection"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_shop_hero_buttons" SET "button_text" = "words"."button_text" FROM "_pages_v_blocks_shop_hero_buttons_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_shop_hero_buttons"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_shop_hero" SET "eyebrow" = "words"."eyebrow", "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_shop_hero_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_shop_hero"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_slider_quote" SET "title" = "words"."title", "button_text" = "words"."button_text" FROM "_pages_v_blocks_slider_quote_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_slider_quote"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_split_content_facts" SET "label" = "words"."label", "description" = "words"."description" FROM "_pages_v_blocks_split_content_facts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_split_content_facts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_split_content" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_split_content_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_split_content"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_split_icon_parts" SET "title" = "words"."title", "text" = "words"."text", "button_text" = "words"."button_text" FROM "_pages_v_blocks_split_icon_parts_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_split_icon_parts"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_split_icon" SET "title" = "words"."title" FROM "_pages_v_blocks_split_icon_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_split_icon"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_welcome_offer_benefits" SET "text" = "words"."text" FROM "_pages_v_blocks_welcome_offer_benefits_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_welcome_offer_benefits"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v_blocks_welcome_offer" SET "title" = "words"."title", "text" = "words"."text" FROM "_pages_v_blocks_welcome_offer_locales" "words" WHERE "words"."_parent_id" = "_pages_v_blocks_welcome_offer"."id" AND "words"."_locale" = 'nl';
  UPDATE "_pages_v" SET "version_title" = "words"."version_title", "version_text" = "words"."version_text", "version_meta_title" = "words"."version_meta_title", "version_meta_description" = "words"."version_meta_description" FROM "_pages_v_locales" "words" WHERE "words"."_parent_id" = "_pages_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "articles" SET "title" = "words"."title", "summary" = "words"."summary", "text" = "words"."text", "meta_title" = "words"."meta_title", "meta_description" = "words"."meta_description" FROM "articles_locales" "words" WHERE "words"."_parent_id" = "articles"."id" AND "words"."_locale" = 'nl';
  UPDATE "_articles_v" SET "version_title" = "words"."version_title", "version_summary" = "words"."version_summary", "version_text" = "words"."version_text", "version_meta_title" = "words"."version_meta_title", "version_meta_description" = "words"."version_meta_description" FROM "_articles_v_locales" "words" WHERE "words"."_parent_id" = "_articles_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "topics" SET "name" = "words"."name", "meta_title" = "words"."meta_title", "meta_description" = "words"."meta_description" FROM "topics_locales" "words" WHERE "words"."_parent_id" = "topics"."id" AND "words"."_locale" = 'nl';
  UPDATE "questions" SET "question" = "words"."question", "answer" = "words"."answer" FROM "questions_locales" "words" WHERE "words"."_parent_id" = "questions"."id" AND "words"."_locale" = 'nl';
  UPDATE "_questions_v" SET "version_question" = "words"."version_question", "version_answer" = "words"."version_answer" FROM "_questions_v_locales" "words" WHERE "words"."_parent_id" = "_questions_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "question_groups" SET "name" = "words"."name" FROM "question_groups_locales" "words" WHERE "words"."_parent_id" = "question_groups"."id" AND "words"."_locale" = 'nl';
  UPDATE "quotes" SET "role" = "words"."role", "text" = "words"."text" FROM "quotes_locales" "words" WHERE "words"."_parent_id" = "quotes"."id" AND "words"."_locale" = 'nl';
  UPDATE "_quotes_v" SET "version_role" = "words"."version_role", "version_text" = "words"."version_text" FROM "_quotes_v_locales" "words" WHERE "words"."_parent_id" = "_quotes_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "menus_items_children" SET "text" = "words"."text" FROM "menus_items_children_locales" "words" WHERE "words"."_parent_id" = "menus_items_children"."id" AND "words"."_locale" = 'nl';
  UPDATE "menus_items" SET "text" = "words"."text", "overview_text" = "words"."overview_text" FROM "menus_items_locales" "words" WHERE "words"."_parent_id" = "menus_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "_menus_v_version_items_children" SET "text" = "words"."text" FROM "_menus_v_version_items_children_locales" "words" WHERE "words"."_parent_id" = "_menus_v_version_items_children"."id" AND "words"."_locale" = 'nl';
  UPDATE "_menus_v_version_items" SET "text" = "words"."text", "overview_text" = "words"."overview_text" FROM "_menus_v_version_items_locales" "words" WHERE "words"."_parent_id" = "_menus_v_version_items"."id" AND "words"."_locale" = 'nl';
  UPDATE "media" SET "alternative_text" = "words"."alternative_text" FROM "media_locales" "words" WHERE "words"."_parent_id" = "media"."id" AND "words"."_locale" = 'nl';
  UPDATE "error_pages" SET "not_found_title" = "words"."not_found_title", "not_found_text" = "words"."not_found_text" FROM "error_pages_locales" "words" WHERE "words"."_parent_id" = "error_pages"."id" AND "words"."_locale" = 'nl';
  UPDATE "_error_pages_v" SET "version_not_found_title" = "words"."version_not_found_title", "version_not_found_text" = "words"."version_not_found_text" FROM "_error_pages_v_locales" "words" WHERE "words"."_parent_id" = "_error_pages_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "footer" SET "newsletter_title" = "words"."newsletter_title", "newsletter_text" = "words"."newsletter_text" FROM "footer_locales" "words" WHERE "words"."_parent_id" = "footer"."id" AND "words"."_locale" = 'nl';
  UPDATE "_footer_v" SET "version_newsletter_title" = "words"."version_newsletter_title", "version_newsletter_text" = "words"."version_newsletter_text" FROM "_footer_v_locales" "words" WHERE "words"."_parent_id" = "_footer_v"."id" AND "words"."_locale" = 'nl';
  UPDATE "packages_page" SET "title" = "words"."title", "text" = "words"."text", "question" = "words"."question", "google_text" = "words"."google_text" FROM "packages_page_locales" "words" WHERE "words"."_parent_id" = "packages_page"."id" AND "words"."_locale" = 'nl';
  UPDATE "_packages_page_v" SET "version_title" = "words"."version_title", "version_text" = "words"."version_text", "version_question" = "words"."version_question", "version_google_text" = "words"."version_google_text" FROM "_packages_page_v_locales" "words" WHERE "words"."_parent_id" = "_packages_page_v"."id" AND "words"."_locale" = 'nl';
  ALTER TABLE "topics" ALTER COLUMN "name" SET NOT NULL;
  ALTER TABLE "question_groups" ALTER COLUMN "name" SET NOT NULL;
  DROP TABLE "pages_blocks_accordion_items_locales" CASCADE;
  DROP TABLE "pages_blocks_accordion_locales" CASCADE;
  DROP TABLE "pages_blocks_account_dashboard_locales" CASCADE;
  DROP TABLE "pages_blocks_bundle_locales" CASCADE;
  DROP TABLE "pages_blocks_cart_locales" CASCADE;
  DROP TABLE "pages_blocks_catering_occasions_parts_locales" CASCADE;
  DROP TABLE "pages_blocks_catering_amounts_portions_locales" CASCADE;
  DROP TABLE "pages_blocks_catering_questions_items_locales" CASCADE;
  DROP TABLE "pages_blocks_catering_locales" CASCADE;
  DROP TABLE "pages_blocks_checkout_locales" CASCADE;
  DROP TABLE "pages_blocks_company_details_locales" CASCADE;
  DROP TABLE "pages_blocks_contact_questions_items_locales" CASCADE;
  DROP TABLE "pages_blocks_contact_locales" CASCADE;
  DROP TABLE "pages_blocks_counter_items_locales" CASCADE;
  DROP TABLE "pages_blocks_form_locales" CASCADE;
  DROP TABLE "pages_blocks_google_map_locales" CASCADE;
  DROP TABLE "pages_blocks_hero_header_compact_locales" CASCADE;
  DROP TABLE "pages_blocks_home_shop_facts_locales" CASCADE;
  DROP TABLE "pages_blocks_home_catering_facts_locales" CASCADE;
  DROP TABLE "pages_blocks_home_locales" CASCADE;
  DROP TABLE "pages_blocks_image_grid_items_locales" CASCADE;
  DROP TABLE "pages_blocks_image_grid_locales" CASCADE;
  DROP TABLE "pages_blocks_knowledge_base_locales" CASCADE;
  DROP TABLE "pages_blocks_latest_articles_locales" CASCADE;
  DROP TABLE "pages_blocks_ordering_facts_locales" CASCADE;
  DROP TABLE "pages_blocks_photo_gallery_locales" CASCADE;
  DROP TABLE "pages_blocks_product_overview_locales" CASCADE;
  DROP TABLE "pages_blocks_product_selection_locales" CASCADE;
  DROP TABLE "pages_blocks_shop_hero_buttons_locales" CASCADE;
  DROP TABLE "pages_blocks_shop_hero_locales" CASCADE;
  DROP TABLE "pages_blocks_slider_quote_locales" CASCADE;
  DROP TABLE "pages_blocks_split_content_facts_locales" CASCADE;
  DROP TABLE "pages_blocks_split_content_locales" CASCADE;
  DROP TABLE "pages_blocks_split_icon_parts_locales" CASCADE;
  DROP TABLE "pages_blocks_split_icon_locales" CASCADE;
  DROP TABLE "pages_blocks_welcome_offer_benefits_locales" CASCADE;
  DROP TABLE "pages_blocks_welcome_offer_locales" CASCADE;
  DROP TABLE "pages_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_accordion_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_accordion_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_account_dashboard_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_bundle_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_cart_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_occasions_parts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_amounts_portions_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_questions_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_checkout_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_company_details_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_contact_questions_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_contact_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_counter_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_form_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_google_map_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_hero_header_compact_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_home_shop_facts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_home_catering_facts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_home_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_image_grid_items_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_image_grid_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_knowledge_base_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_latest_articles_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_ordering_facts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_photo_gallery_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_product_overview_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_product_selection_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_shop_hero_buttons_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_shop_hero_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_slider_quote_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_split_content_facts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_split_content_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_split_icon_parts_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_split_icon_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_welcome_offer_benefits_locales" CASCADE;
  DROP TABLE "_pages_v_blocks_welcome_offer_locales" CASCADE;
  DROP TABLE "_pages_v_locales" CASCADE;
  DROP TABLE "articles_locales" CASCADE;
  DROP TABLE "_articles_v_locales" CASCADE;
  DROP TABLE "topics_locales" CASCADE;
  DROP TABLE "questions_locales" CASCADE;
  DROP TABLE "_questions_v_locales" CASCADE;
  DROP TABLE "question_groups_locales" CASCADE;
  DROP TABLE "quotes_locales" CASCADE;
  DROP TABLE "_quotes_v_locales" CASCADE;
  DROP TABLE "menus_items_children_locales" CASCADE;
  DROP TABLE "menus_items_locales" CASCADE;
  DROP TABLE "_menus_v_version_items_children_locales" CASCADE;
  DROP TABLE "_menus_v_version_items_locales" CASCADE;
  DROP TABLE "media_locales" CASCADE;
  DROP TABLE "error_pages_locales" CASCADE;
  DROP TABLE "_error_pages_v_locales" CASCADE;
  DROP TABLE "footer_locales" CASCADE;
  DROP TABLE "_footer_v_locales" CASCADE;
  DROP TABLE "packages_page_locales" CASCADE;
  DROP TABLE "_packages_page_v_locales" CASCADE;
  ALTER TABLE "_pages_v" DROP COLUMN "snapshot";
  ALTER TABLE "_pages_v" DROP COLUMN "published_locale";
  ALTER TABLE "_articles_v" DROP COLUMN "snapshot";
  ALTER TABLE "_articles_v" DROP COLUMN "published_locale";
  ALTER TABLE "_questions_v" DROP COLUMN "snapshot";
  ALTER TABLE "_questions_v" DROP COLUMN "published_locale";
  ALTER TABLE "_quotes_v" DROP COLUMN "snapshot";
  ALTER TABLE "_quotes_v" DROP COLUMN "published_locale";
  ALTER TABLE "_logos_v" DROP COLUMN "snapshot";
  ALTER TABLE "_logos_v" DROP COLUMN "published_locale";
  ALTER TABLE "_menus_v" DROP COLUMN "snapshot";
  ALTER TABLE "_menus_v" DROP COLUMN "published_locale";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "snapshot";
  ALTER TABLE "_menu_designs_v" DROP COLUMN "published_locale";
  ALTER TABLE "_footer_v" DROP COLUMN "snapshot";
  ALTER TABLE "_footer_v" DROP COLUMN "published_locale";
  DROP TYPE "public"."_locales";
  DROP TYPE "public"."enum__pages_v_published_locale";
  DROP TYPE "public"."enum__articles_v_published_locale";
  DROP TYPE "public"."enum__questions_v_published_locale";
  DROP TYPE "public"."enum__quotes_v_published_locale";
  DROP TYPE "public"."enum__logos_v_published_locale";
  DROP TYPE "public"."enum__menus_v_published_locale";
  DROP TYPE "public"."enum__menu_designs_v_published_locale";
  DROP TYPE "public"."enum__footer_v_published_locale";`)
}
