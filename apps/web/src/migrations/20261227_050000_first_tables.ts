import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."link_kind" AS ENUM('page', 'article', 'dish', 'category', 'package', 'own_address');
  CREATE TYPE "public"."button_look" AS ENUM('primary', 'link');
  CREATE TYPE "public"."enum_pages_blocks_form_form" AS ENUM('catering', 'contact', 'newsletter');
  CREATE TYPE "public"."menu_selection_mode" AS ENUM('automatic', 'manual');
  CREATE TYPE "public"."fact_drawing" AS ENUM('grill', 'butcher', 'groceries', 'parcel', 'birthday', 'gathering', 'dinner');
  CREATE TYPE "public"."part_drawing" AS ENUM('grill', 'butcher', 'groceries', 'parcel', 'birthday', 'gathering', 'dinner', 'bag', 'wheat', 'cloche', 'clock');
  CREATE TYPE "public"."enum_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__pages_v_blocks_form_form" AS ENUM('catering', 'contact', 'newsletter');
  CREATE TYPE "public"."enum__pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_articles_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__articles_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_questions_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__questions_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_quotes_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__quotes_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_logos_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__logos_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_menus_place" AS ENUM('main', 'footer', 'legal');
  CREATE TYPE "public"."enum_menus_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__menus_v_version_place" AS ENUM('main', 'footer', 'legal');
  CREATE TYPE "public"."enum__menus_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_menu_designs_design" AS ENUM('classic', 'creme', 'trifold', 'table', 'grillmenu', 'menucard');
  CREATE TYPE "public"."enum_menu_designs_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__menu_designs_v_version_design" AS ENUM('classic', 'creme', 'trifold', 'table', 'grillmenu', 'menucard');
  CREATE TYPE "public"."enum__menu_designs_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."redirect_target" AS ENUM('reference', 'shop', 'custom', 'gone');
  CREATE TYPE "public"."redirect_shop_kind" AS ENUM('dish', 'category', 'package', 'tag', 'term');
  CREATE TYPE "public"."enum_redirects_type" AS ENUM('308', '307');
  CREATE TYPE "public"."enum_redirects_made_by" AS ENUM('owner', 'itself', 'move');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  CREATE TYPE "public"."enum_footer_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__footer_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "pages_blocks_accordion_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb
  );
  
  CREATE TABLE "pages_blocks_accordion" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"use_questions" boolean DEFAULT true,
  	"choose_questions" boolean DEFAULT false,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_account_dashboard" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"intro" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_bundle" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_cart" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Winkelmandje',
  	"text" varchar,
  	"shows_extras" boolean DEFAULT true,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_catering_occasions_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"drawing" "part_drawing",
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "pages_blocks_catering_amounts_portions" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"advice" varchar,
  	"dish" varchar
  );
  
  CREATE TABLE "pages_blocks_catering_questions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb
  );
  
  CREATE TABLE "pages_blocks_catering" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"start_text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"occasions_is_shown" boolean DEFAULT true,
  	"occasions_title" varchar,
  	"amounts_is_shown" boolean DEFAULT true,
  	"amounts_title" varchar,
  	"amounts_article_id" integer,
  	"request_is_shown" boolean DEFAULT true,
  	"request_title" varchar,
  	"request_text" varchar,
  	"request_first" varchar,
  	"request_second" varchar,
  	"questions_is_shown" boolean DEFAULT true,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_photo_id" integer,
  	"questions_button_text" varchar,
  	"questions_button_kind" "link_kind",
  	"questions_button_page_id" integer,
  	"questions_button_article_id" integer,
  	"questions_button_dish" varchar,
  	"questions_button_category" varchar,
  	"questions_button_package" varchar,
  	"questions_button_url" varchar,
  	"questions_button_new_tab" boolean DEFAULT false,
  	"questions_use_questions" boolean DEFAULT true,
  	"questions_choose_questions" boolean DEFAULT false,
  	"reviews_is_shown" boolean DEFAULT true,
  	"reviews_title" varchar,
  	"reviews_button_text" varchar,
  	"reviews_button_kind" "link_kind",
  	"reviews_button_page_id" integer,
  	"reviews_button_article_id" integer,
  	"reviews_button_dish" varchar,
  	"reviews_button_category" varchar,
  	"reviews_button_package" varchar,
  	"reviews_button_url" varchar,
  	"reviews_button_new_tab" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_checkout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar DEFAULT 'Afrekenen',
  	"text" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_company_details" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_consent_switches" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar DEFAULT 'toestemming',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_contact_questions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb
  );
  
  CREATE TABLE "pages_blocks_contact" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"phone_text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"options_title" varchar,
  	"visit_is_shown" boolean DEFAULT true,
  	"visit_title" varchar,
  	"visit_text" jsonb,
  	"visit_show_hours" boolean DEFAULT true,
  	"visit_show_map" boolean DEFAULT true,
  	"details_is_shown" boolean DEFAULT true,
  	"details_button_text" varchar,
  	"details_button_kind" "link_kind",
  	"details_button_page_id" integer,
  	"details_button_article_id" integer,
  	"details_button_dish" varchar,
  	"details_button_category" varchar,
  	"details_button_package" varchar,
  	"details_button_url" varchar,
  	"details_button_new_tab" boolean DEFAULT false,
  	"form_is_shown" boolean DEFAULT true,
  	"form_title" varchar,
  	"form_text" varchar,
  	"questions_is_shown" boolean DEFAULT true,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_photo_id" integer,
  	"questions_button_text" varchar,
  	"questions_button_kind" "link_kind",
  	"questions_button_page_id" integer,
  	"questions_button_article_id" integer,
  	"questions_button_dish" varchar,
  	"questions_button_category" varchar,
  	"questions_button_package" varchar,
  	"questions_button_url" varchar,
  	"questions_button_new_tab" boolean DEFAULT false,
  	"questions_use_questions" boolean DEFAULT true,
  	"questions_choose_questions" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_cookie_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_counter_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"prefix" varchar,
  	"number" numeric,
  	"suffix" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_counter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar,
  	"text" varchar,
  	"form" "enum_pages_blocks_form_form",
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_google_map" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar,
  	"text" jsonb,
  	"show_content" boolean DEFAULT true,
  	"show_contact" boolean DEFAULT true,
  	"show_hours" boolean DEFAULT true,
  	"show_map" boolean DEFAULT true,
  	"show_address" boolean DEFAULT true,
  	"show_phone" boolean DEFAULT true,
  	"show_email" boolean DEFAULT true,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_hero_header_compact" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"photo_id" integer,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_home_shop_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar
  );
  
  CREATE TABLE "pages_blocks_home_catering_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar
  );
  
  CREATE TABLE "pages_blocks_home" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"shop_text" varchar,
  	"shop_photo_id" integer,
  	"catering_is_shown" boolean DEFAULT true,
  	"catering_title" varchar,
  	"catering_text" varchar,
  	"catering_photo_id" integer,
  	"catering_button_text" varchar,
  	"catering_button_kind" "link_kind",
  	"catering_button_page_id" integer,
  	"catering_button_article_id" integer,
  	"catering_button_dish" varchar,
  	"catering_button_category" varchar,
  	"catering_button_package" varchar,
  	"catering_button_url" varchar,
  	"catering_button_new_tab" boolean DEFAULT false,
  	"reviews_is_shown" boolean DEFAULT true,
  	"reviews_rating" numeric,
  	"reviews_rating_text" varchar,
  	"steps_is_shown" boolean DEFAULT true,
  	"steps_title" varchar,
  	"steps_first_title" varchar,
  	"steps_first_text" varchar,
  	"steps_second_title" varchar,
  	"steps_second_text" varchar,
  	"steps_third_title" varchar,
  	"steps_third_text" varchar,
  	"articles_is_shown" boolean DEFAULT true,
  	"articles_title" varchar DEFAULT 'Uit de kennisbank',
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_image_grid_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"link_text" varchar,
  	"link_kind" "link_kind",
  	"link_page_id" integer,
  	"link_article_id" integer,
  	"link_dish" varchar,
  	"link_category" varchar,
  	"link_package" varchar,
  	"link_url" varchar,
  	"link_new_tab" boolean DEFAULT false
  );
  
  CREATE TABLE "pages_blocks_image_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_knowledge_base" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Alle artikelen',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_latest_articles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Uit de kennisbank',
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"count" numeric DEFAULT 3,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_menu_board" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_menu_book_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"category" varchar,
  	"column_group" varchar,
  	"is_tall" boolean DEFAULT false
  );
  
  CREATE TABLE "pages_blocks_menu_book" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"selection_mode" "menu_selection_mode" DEFAULT 'automatic',
  	"show_ingredients" boolean DEFAULT true,
  	"show_allergens" boolean DEFAULT true,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_ordering_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Praktische informatie',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_photo_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_product_overview" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"shows_text" boolean DEFAULT true,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_product_selection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_shop_hero_buttons" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary'
  );
  
  CREATE TABLE "pages_blocks_shop_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"title" varchar,
  	"text" varchar,
  	"photo_id" integer,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_slider_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_split_content_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar
  );
  
  CREATE TABLE "pages_blocks_split_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"photo_id" integer,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_split_icon_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"drawing" "part_drawing",
  	"title" varchar,
  	"text" jsonb,
  	"photo_id" integer,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary'
  );
  
  CREATE TABLE "pages_blocks_split_icon" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages_blocks_welcome_offer_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_blocks_welcome_offer" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Welkom bij Mino',
  	"text" varchar,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"title" varchar,
  	"text" jsonb,
  	"photo_id" integer,
  	"address" varchar,
  	"password" varchar,
  	"old_id" numeric,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_out_of_google" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "pages_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"question_groups_id" integer,
  	"questions_id" integer,
  	"media_id" integer,
  	"quotes_id" integer
  );
  
  CREATE TABLE "_pages_v_blocks_accordion_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_accordion" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"use_questions" boolean DEFAULT true,
  	"choose_questions" boolean DEFAULT false,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_account_dashboard" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"intro" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_bundle" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cart" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Winkelmandje',
  	"text" varchar,
  	"shows_extras" boolean DEFAULT true,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catering_occasions_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"drawing" "part_drawing",
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catering_amounts_portions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"advice" varchar,
  	"dish" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catering_questions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_catering" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"start_text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"occasions_is_shown" boolean DEFAULT true,
  	"occasions_title" varchar,
  	"amounts_is_shown" boolean DEFAULT true,
  	"amounts_title" varchar,
  	"amounts_article_id" integer,
  	"request_is_shown" boolean DEFAULT true,
  	"request_title" varchar,
  	"request_text" varchar,
  	"request_first" varchar,
  	"request_second" varchar,
  	"questions_is_shown" boolean DEFAULT true,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_photo_id" integer,
  	"questions_button_text" varchar,
  	"questions_button_kind" "link_kind",
  	"questions_button_page_id" integer,
  	"questions_button_article_id" integer,
  	"questions_button_dish" varchar,
  	"questions_button_category" varchar,
  	"questions_button_package" varchar,
  	"questions_button_url" varchar,
  	"questions_button_new_tab" boolean DEFAULT false,
  	"questions_use_questions" boolean DEFAULT true,
  	"questions_choose_questions" boolean DEFAULT false,
  	"reviews_is_shown" boolean DEFAULT true,
  	"reviews_title" varchar,
  	"reviews_button_text" varchar,
  	"reviews_button_kind" "link_kind",
  	"reviews_button_page_id" integer,
  	"reviews_button_article_id" integer,
  	"reviews_button_dish" varchar,
  	"reviews_button_category" varchar,
  	"reviews_button_package" varchar,
  	"reviews_button_url" varchar,
  	"reviews_button_new_tab" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_checkout" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar DEFAULT 'Afrekenen',
  	"text" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_company_details" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_consent_switches" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar DEFAULT 'toestemming',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_contact_questions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" jsonb,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_contact" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"phone_text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"options_title" varchar,
  	"visit_is_shown" boolean DEFAULT true,
  	"visit_title" varchar,
  	"visit_text" jsonb,
  	"visit_show_hours" boolean DEFAULT true,
  	"visit_show_map" boolean DEFAULT true,
  	"details_is_shown" boolean DEFAULT true,
  	"details_button_text" varchar,
  	"details_button_kind" "link_kind",
  	"details_button_page_id" integer,
  	"details_button_article_id" integer,
  	"details_button_dish" varchar,
  	"details_button_category" varchar,
  	"details_button_package" varchar,
  	"details_button_url" varchar,
  	"details_button_new_tab" boolean DEFAULT false,
  	"form_is_shown" boolean DEFAULT true,
  	"form_title" varchar,
  	"form_text" varchar,
  	"questions_is_shown" boolean DEFAULT true,
  	"questions_title" varchar,
  	"questions_text" varchar,
  	"questions_photo_id" integer,
  	"questions_button_text" varchar,
  	"questions_button_kind" "link_kind",
  	"questions_button_page_id" integer,
  	"questions_button_article_id" integer,
  	"questions_button_dish" varchar,
  	"questions_button_category" varchar,
  	"questions_button_package" varchar,
  	"questions_button_url" varchar,
  	"questions_button_new_tab" boolean DEFAULT false,
  	"questions_use_questions" boolean DEFAULT true,
  	"questions_choose_questions" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_cookie_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_counter_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"prefix" varchar,
  	"number" numeric,
  	"suffix" varchar,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_counter" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_form" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar,
  	"text" varchar,
  	"form" "enum__pages_v_blocks_form_form",
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_google_map" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"title" varchar,
  	"text" jsonb,
  	"show_content" boolean DEFAULT true,
  	"show_contact" boolean DEFAULT true,
  	"show_hours" boolean DEFAULT true,
  	"show_map" boolean DEFAULT true,
  	"show_address" boolean DEFAULT true,
  	"show_phone" boolean DEFAULT true,
  	"show_email" boolean DEFAULT true,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_hero_header_compact" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"photo_id" integer,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_home_shop_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_home_catering_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_home" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"shop_text" varchar,
  	"shop_photo_id" integer,
  	"catering_is_shown" boolean DEFAULT true,
  	"catering_title" varchar,
  	"catering_text" varchar,
  	"catering_photo_id" integer,
  	"catering_button_text" varchar,
  	"catering_button_kind" "link_kind",
  	"catering_button_page_id" integer,
  	"catering_button_article_id" integer,
  	"catering_button_dish" varchar,
  	"catering_button_category" varchar,
  	"catering_button_package" varchar,
  	"catering_button_url" varchar,
  	"catering_button_new_tab" boolean DEFAULT false,
  	"reviews_is_shown" boolean DEFAULT true,
  	"reviews_rating" numeric,
  	"reviews_rating_text" varchar,
  	"steps_is_shown" boolean DEFAULT true,
  	"steps_title" varchar,
  	"steps_first_title" varchar,
  	"steps_first_text" varchar,
  	"steps_second_title" varchar,
  	"steps_second_text" varchar,
  	"steps_third_title" varchar,
  	"steps_third_text" varchar,
  	"articles_is_shown" boolean DEFAULT true,
  	"articles_title" varchar DEFAULT 'Uit de kennisbank',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_image_grid_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"link_text" varchar,
  	"link_kind" "link_kind",
  	"link_page_id" integer,
  	"link_article_id" integer,
  	"link_dish" varchar,
  	"link_category" varchar,
  	"link_package" varchar,
  	"link_url" varchar,
  	"link_new_tab" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_image_grid" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_knowledge_base" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Alle artikelen',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_latest_articles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Uit de kennisbank',
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"count" numeric DEFAULT 3,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_menu_board" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_menu_book_categories" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"category" varchar,
  	"column_group" varchar,
  	"is_tall" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_menu_book" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"selection_mode" "menu_selection_mode" DEFAULT 'automatic',
  	"show_ingredients" boolean DEFAULT true,
  	"show_allergens" boolean DEFAULT true,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_ordering_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Praktische informatie',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_photo_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_product_overview" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"shows_text" boolean DEFAULT true,
  	"title" varchar,
  	"text" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_product_selection" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_shop_hero_buttons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_shop_hero" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"eyebrow" varchar,
  	"title" varchar,
  	"text" varchar,
  	"photo_id" integer,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_slider_quote" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_split_content_facts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"drawing" "fact_drawing",
  	"description" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_split_content" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" jsonb,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"photo_id" integer,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_split_icon_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"drawing" "part_drawing",
  	"title" varchar,
  	"text" jsonb,
  	"photo_id" integer,
  	"button_text" varchar,
  	"button_kind" "link_kind",
  	"button_page_id" integer,
  	"button_article_id" integer,
  	"button_dish" varchar,
  	"button_category" varchar,
  	"button_package" varchar,
  	"button_url" varchar,
  	"button_new_tab" boolean DEFAULT false,
  	"button_look" "button_look" DEFAULT 'primary',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_split_icon" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_welcome_offer_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_welcome_offer" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Welkom bij Mino',
  	"text" varchar,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_title" varchar,
  	"version_text" jsonb,
  	"version_photo_id" integer,
  	"version_address" varchar,
  	"version_password" varchar,
  	"version_old_id" numeric,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_out_of_google" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_pages_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"question_groups_id" integer,
  	"questions_id" integer,
  	"media_id" integer,
  	"quotes_id" integer
  );
  
  CREATE TABLE "articles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"summary" varchar,
  	"text" jsonb,
  	"photo_id" integer,
  	"address" varchar,
  	"topic_id" integer,
  	"date" timestamp(3) with time zone,
  	"old_id" numeric,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_out_of_google" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_articles_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_articles_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_summary" varchar,
  	"version_text" jsonb,
  	"version_photo_id" integer,
  	"version_address" varchar,
  	"version_topic_id" integer,
  	"version_date" timestamp(3) with time zone,
  	"version_old_id" numeric,
  	"version_meta_title" varchar,
  	"version_meta_description" varchar,
  	"version_meta_out_of_google" boolean DEFAULT false,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__articles_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "topics" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar NOT NULL,
  	"address" varchar,
  	"old_id" numeric,
  	"meta_title" varchar,
  	"meta_description" varchar,
  	"meta_out_of_google" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "questions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"question" varchar,
  	"answer" jsonb,
  	"group_id" integer,
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_questions_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_questions_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_question" varchar,
  	"version_answer" jsonb,
  	"version_group_id" integer,
  	"version_old_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__questions_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "question_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar NOT NULL,
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "quotes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar,
  	"role" varchar,
  	"text" varchar,
  	"photo_id" integer,
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_quotes_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_quotes_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_name" varchar,
  	"version_role" varchar,
  	"version_text" varchar,
  	"version_photo_id" integer,
  	"version_old_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__quotes_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "logos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar,
  	"picture_id" integer,
  	"link_kind" "link_kind",
  	"link_page_id" integer,
  	"link_article_id" integer,
  	"link_dish" varchar,
  	"link_category" varchar,
  	"link_package" varchar,
  	"link_url" varchar,
  	"link_new_tab" boolean DEFAULT false,
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_logos_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_logos_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_name" varchar,
  	"version_picture_id" integer,
  	"version_link_kind" "link_kind",
  	"version_link_page_id" integer,
  	"version_link_article_id" integer,
  	"version_link_dish" varchar,
  	"version_link_category" varchar,
  	"version_link_package" varchar,
  	"version_link_url" varchar,
  	"version_link_new_tab" boolean DEFAULT false,
  	"version_old_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__logos_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "menus_items_children" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"kind" "link_kind",
  	"page_id" integer,
  	"article_id" integer,
  	"dish" varchar,
  	"category" varchar,
  	"package" varchar,
  	"url" varchar,
  	"new_tab" boolean DEFAULT false,
  	"photo_id" integer,
  	"at_bottom" boolean DEFAULT false
  );
  
  CREATE TABLE "menus_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"kind" "link_kind",
  	"page_id" integer,
  	"article_id" integer,
  	"dish" varchar,
  	"category" varchar,
  	"package" varchar,
  	"url" varchar,
  	"new_tab" boolean DEFAULT false,
  	"photo_id" integer,
  	"overview_text" varchar,
  	"show_packages" boolean DEFAULT false,
  	"show_menu_sections" boolean DEFAULT false
  );
  
  CREATE TABLE "menus" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"place" "enum_menus_place",
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_menus_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_menus_v_version_items_children" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"kind" "link_kind",
  	"page_id" integer,
  	"article_id" integer,
  	"dish" varchar,
  	"category" varchar,
  	"package" varchar,
  	"url" varchar,
  	"new_tab" boolean DEFAULT false,
  	"photo_id" integer,
  	"at_bottom" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_menus_v_version_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"kind" "link_kind",
  	"page_id" integer,
  	"article_id" integer,
  	"dish" varchar,
  	"category" varchar,
  	"package" varchar,
  	"url" varchar,
  	"new_tab" boolean DEFAULT false,
  	"photo_id" integer,
  	"overview_text" varchar,
  	"show_packages" boolean DEFAULT false,
  	"show_menu_sections" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_menus_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_place" "enum__menus_v_version_place",
  	"version_old_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__menus_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "menu_designs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_order" varchar,
  	"name" varchar,
  	"design" "enum_menu_designs_design",
  	"on" boolean DEFAULT true,
  	"classic_classic_background_image_id" integer,
  	"classic_classic_show_images" boolean DEFAULT true,
  	"classic_classic_show_allergens" boolean DEFAULT false,
  	"classic_classic_uppercase_names" boolean DEFAULT true,
  	"creme_creme_special_title" varchar DEFAULT '',
  	"creme_creme_special_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal',
  	"creme_creme_special_panel_intro" varchar DEFAULT 'Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad.',
  	"creme_creme_classic_title" varchar DEFAULT '',
  	"creme_creme_classic_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal',
  	"creme_creme_trio_one_title" varchar DEFAULT '',
  	"creme_creme_trio_one_eyebrow" varchar DEFAULT '100% halal',
  	"creme_creme_trio_two_title" varchar DEFAULT '',
  	"creme_creme_trio_two_eyebrow" varchar DEFAULT '100% halal',
  	"creme_creme_trio_three_title" varchar DEFAULT '',
  	"creme_creme_trio_three_eyebrow" varchar DEFAULT '100% halal',
  	"creme_creme_grill_title" varchar DEFAULT '',
  	"creme_creme_grill_eyebrow" varchar DEFAULT 'Van de grill · 100% halal',
  	"creme_creme_grill_left_intro" varchar DEFAULT 'Met rijst of patat, salade en saus',
  	"creme_creme_grill_panel_title" varchar DEFAULT 'Spareribs',
  	"creme_creme_grill_right_intro" varchar DEFAULT 'Met patat, salade en saus naar keuze',
  	"creme_creme_grill_box_title" varchar DEFAULT 'Dönerbox',
  	"creme_creme_grill_box_note" varchar DEFAULT 'Met patat en salade',
  	"creme_creme_snacks_title" varchar DEFAULT '',
  	"creme_creme_snacks_eyebrow" varchar DEFAULT '100% halal',
  	"creme_creme_snacks_left_intro" varchar DEFAULT 'Met salade en saus naar keuze',
  	"creme_creme_snacks_box_title" varchar DEFAULT 'Patat',
  	"creme_creme_snacks_middle_intro" varchar DEFAULT 'Dunne Turkse pizza (lahmacun)',
  	"creme_creme_snacks_right_intro" varchar DEFAULT 'Mino burger: huisgemaakte runderburger van 120 gram',
  	"creme_creme_extra_eyebrow" varchar DEFAULT '100% halal',
  	"grillmenu_grillmenu_front_eyebrow" varchar DEFAULT 'Menukaart · Afhalen en bezorgen',
  	"grillmenu_grillmenu_front_title" varchar DEFAULT '',
  	"grillmenu_grillmenu_front_intro" varchar DEFAULT 'Elke dag vers bereid met 100% halal vlees en kip.',
  	"grillmenu_grillmenu_tagline" varchar DEFAULT '100% halal vlees · dagelijks vers bereid',
  	"menucard_menucard_cover_title" varchar DEFAULT 'Vers van de grill.',
  	"menucard_menucard_cover_intro" varchar DEFAULT 'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.',
  	"menucard_menucard_cover_services" varchar DEFAULT 'Afhalen · Bezorgen · Catering',
  	"menucard_menucard_pizza_title" varchar DEFAULT 'Pizza’s',
  	"menucard_menucard_grill_title" varchar DEFAULT 'Grill en kapsalon',
  	"menucard_menucard_halal_title" varchar DEFAULT '100% halal vlees',
  	"menucard_menucard_halal_note" varchar DEFAULT 'Dagelijks vers bereid',
  	"menucard_menucard_promise_title" varchar DEFAULT '100% halal gecertificeerd vlees',
  	"menucard_menucard_promise_note" varchar DEFAULT 'Dagelijks vers bereid, sinds 2019',
  	"menucard_menucard_order_title" varchar DEFAULT 'Zo bestel je',
  	"menucard_menucard_pickup_note" varchar DEFAULT 'Bestel online en kies je afhaalmoment',
  	"menucard_menucard_delivery_note" varchar DEFAULT 'Zoek op Mino Grill & Toast',
  	"menucard_menucard_address_note" varchar DEFAULT 'ruim gratis parkeren',
  	"menucard_menucard_catering_title" varchar DEFAULT 'Catering',
  	"menucard_menucard_catering_text" varchar DEFAULT 'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.',
  	"menucard_menucard_extra_note" varchar DEFAULT 'DHL- en Mondial Relay-punt',
  	"table_table_grill_title" varchar DEFAULT 'Van de',
  	"table_table_grill_accent" varchar DEFAULT 'grill.',
  	"table_table_grill_aside" varchar DEFAULT '100% halal vlees',
  	"table_table_kapsalon_eyebrow" varchar DEFAULT 'Klein of groot',
  	"table_table_kapsalon_title" varchar DEFAULT '',
  	"table_table_kapsalon_box_title" varchar DEFAULT 'Dönerbox',
  	"trifold_trifold_flap_eyebrow" varchar DEFAULT 'Snel en lekker',
  	"trifold_trifold_flap_title" varchar DEFAULT '',
  	"trifold_trifold_order_title" varchar DEFAULT 'Zo bestel je.',
  	"trifold_trifold_address_note" varchar DEFAULT 'ruim gratis parkeren',
  	"trifold_trifold_qr_label" varchar DEFAULT 'QR · Thuisbezorgd',
  	"trifold_trifold_qr_title" varchar DEFAULT 'Laat bezorgen via Thuisbezorgd',
  	"trifold_trifold_qr_rating" varchar DEFAULT '',
  	"trifold_trifold_qr_note" varchar DEFAULT '',
  	"trifold_trifold_cover_title" varchar DEFAULT 'Elke dag',
  	"trifold_trifold_cover_accent" varchar DEFAULT 'vers.',
  	"trifold_trifold_cover_intro" varchar DEFAULT 'Afhalen, bezorgen en catering in Alkmaar.',
  	"trifold_trifold_cover_tagline" varchar DEFAULT 'Pizza · Döner · Kapsalon · Schotels · 100% halal',
  	"trifold_trifold_left_eyebrow" varchar DEFAULT 'Uit de oven',
  	"trifold_trifold_left_title" varchar DEFAULT '',
  	"trifold_trifold_left_note" varchar DEFAULT 'Het complete menu staat op minomarkt.nl',
  	"trifold_trifold_middle_eyebrow" varchar DEFAULT '100% halal',
  	"trifold_trifold_middle_title" varchar DEFAULT '',
  	"trifold_trifold_middle_panel_title" varchar DEFAULT 'Spareribs',
  	"trifold_trifold_right_eyebrow" varchar DEFAULT 'Dagelijks vers',
  	"trifold_trifold_right_title" varchar DEFAULT '',
  	"trifold_trifold_right_box_title" varchar DEFAULT 'Dönerbox',
  	"old_id" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_menu_designs_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "menu_designs_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "_menu_designs_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version__order" varchar,
  	"version_name" varchar,
  	"version_design" "enum__menu_designs_v_version_design",
  	"version_on" boolean DEFAULT true,
  	"version_classic_classic_background_image_id" integer,
  	"version_classic_classic_show_images" boolean DEFAULT true,
  	"version_classic_classic_show_allergens" boolean DEFAULT false,
  	"version_classic_classic_uppercase_names" boolean DEFAULT true,
  	"version_creme_creme_special_title" varchar DEFAULT '',
  	"version_creme_creme_special_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal',
  	"version_creme_creme_special_panel_intro" varchar DEFAULT 'Gevouwen en knapperig gebakken, afgetopt met zwart en wit sesamzaad.',
  	"version_creme_creme_classic_title" varchar DEFAULT '',
  	"version_creme_creme_classic_eyebrow" varchar DEFAULT 'Uit de oven · 100% halal',
  	"version_creme_creme_trio_one_title" varchar DEFAULT '',
  	"version_creme_creme_trio_one_eyebrow" varchar DEFAULT '100% halal',
  	"version_creme_creme_trio_two_title" varchar DEFAULT '',
  	"version_creme_creme_trio_two_eyebrow" varchar DEFAULT '100% halal',
  	"version_creme_creme_trio_three_title" varchar DEFAULT '',
  	"version_creme_creme_trio_three_eyebrow" varchar DEFAULT '100% halal',
  	"version_creme_creme_grill_title" varchar DEFAULT '',
  	"version_creme_creme_grill_eyebrow" varchar DEFAULT 'Van de grill · 100% halal',
  	"version_creme_creme_grill_left_intro" varchar DEFAULT 'Met rijst of patat, salade en saus',
  	"version_creme_creme_grill_panel_title" varchar DEFAULT 'Spareribs',
  	"version_creme_creme_grill_right_intro" varchar DEFAULT 'Met patat, salade en saus naar keuze',
  	"version_creme_creme_grill_box_title" varchar DEFAULT 'Dönerbox',
  	"version_creme_creme_grill_box_note" varchar DEFAULT 'Met patat en salade',
  	"version_creme_creme_snacks_title" varchar DEFAULT '',
  	"version_creme_creme_snacks_eyebrow" varchar DEFAULT '100% halal',
  	"version_creme_creme_snacks_left_intro" varchar DEFAULT 'Met salade en saus naar keuze',
  	"version_creme_creme_snacks_box_title" varchar DEFAULT 'Patat',
  	"version_creme_creme_snacks_middle_intro" varchar DEFAULT 'Dunne Turkse pizza (lahmacun)',
  	"version_creme_creme_snacks_right_intro" varchar DEFAULT 'Mino burger: huisgemaakte runderburger van 120 gram',
  	"version_creme_creme_extra_eyebrow" varchar DEFAULT '100% halal',
  	"version_grillmenu_grillmenu_front_eyebrow" varchar DEFAULT 'Menukaart · Afhalen en bezorgen',
  	"version_grillmenu_grillmenu_front_title" varchar DEFAULT '',
  	"version_grillmenu_grillmenu_front_intro" varchar DEFAULT 'Elke dag vers bereid met 100% halal vlees en kip.',
  	"version_grillmenu_grillmenu_tagline" varchar DEFAULT '100% halal vlees · dagelijks vers bereid',
  	"version_menucard_menucard_cover_title" varchar DEFAULT 'Vers van de grill.',
  	"version_menucard_menucard_cover_intro" varchar DEFAULT 'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.',
  	"version_menucard_menucard_cover_services" varchar DEFAULT 'Afhalen · Bezorgen · Catering',
  	"version_menucard_menucard_pizza_title" varchar DEFAULT 'Pizza’s',
  	"version_menucard_menucard_grill_title" varchar DEFAULT 'Grill en kapsalon',
  	"version_menucard_menucard_halal_title" varchar DEFAULT '100% halal vlees',
  	"version_menucard_menucard_halal_note" varchar DEFAULT 'Dagelijks vers bereid',
  	"version_menucard_menucard_promise_title" varchar DEFAULT '100% halal gecertificeerd vlees',
  	"version_menucard_menucard_promise_note" varchar DEFAULT 'Dagelijks vers bereid, sinds 2019',
  	"version_menucard_menucard_order_title" varchar DEFAULT 'Zo bestel je',
  	"version_menucard_menucard_pickup_note" varchar DEFAULT 'Bestel online en kies je afhaalmoment',
  	"version_menucard_menucard_delivery_note" varchar DEFAULT 'Zoek op Mino Grill & Toast',
  	"version_menucard_menucard_address_note" varchar DEFAULT 'ruim gratis parkeren',
  	"version_menucard_menucard_catering_title" varchar DEFAULT 'Catering',
  	"version_menucard_menucard_catering_text" varchar DEFAULT 'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.',
  	"version_menucard_menucard_extra_note" varchar DEFAULT 'DHL- en Mondial Relay-punt',
  	"version_table_table_grill_title" varchar DEFAULT 'Van de',
  	"version_table_table_grill_accent" varchar DEFAULT 'grill.',
  	"version_table_table_grill_aside" varchar DEFAULT '100% halal vlees',
  	"version_table_table_kapsalon_eyebrow" varchar DEFAULT 'Klein of groot',
  	"version_table_table_kapsalon_title" varchar DEFAULT '',
  	"version_table_table_kapsalon_box_title" varchar DEFAULT 'Dönerbox',
  	"version_trifold_trifold_flap_eyebrow" varchar DEFAULT 'Snel en lekker',
  	"version_trifold_trifold_flap_title" varchar DEFAULT '',
  	"version_trifold_trifold_order_title" varchar DEFAULT 'Zo bestel je.',
  	"version_trifold_trifold_address_note" varchar DEFAULT 'ruim gratis parkeren',
  	"version_trifold_trifold_qr_label" varchar DEFAULT 'QR · Thuisbezorgd',
  	"version_trifold_trifold_qr_title" varchar DEFAULT 'Laat bezorgen via Thuisbezorgd',
  	"version_trifold_trifold_qr_rating" varchar DEFAULT '',
  	"version_trifold_trifold_qr_note" varchar DEFAULT '',
  	"version_trifold_trifold_cover_title" varchar DEFAULT 'Elke dag',
  	"version_trifold_trifold_cover_accent" varchar DEFAULT 'vers.',
  	"version_trifold_trifold_cover_intro" varchar DEFAULT 'Afhalen, bezorgen en catering in Alkmaar.',
  	"version_trifold_trifold_cover_tagline" varchar DEFAULT 'Pizza · Döner · Kapsalon · Schotels · 100% halal',
  	"version_trifold_trifold_left_eyebrow" varchar DEFAULT 'Uit de oven',
  	"version_trifold_trifold_left_title" varchar DEFAULT '',
  	"version_trifold_trifold_left_note" varchar DEFAULT 'Het complete menu staat op minomarkt.nl',
  	"version_trifold_trifold_middle_eyebrow" varchar DEFAULT '100% halal',
  	"version_trifold_trifold_middle_title" varchar DEFAULT '',
  	"version_trifold_trifold_middle_panel_title" varchar DEFAULT 'Spareribs',
  	"version_trifold_trifold_right_eyebrow" varchar DEFAULT 'Dagelijks vers',
  	"version_trifold_trifold_right_title" varchar DEFAULT '',
  	"version_trifold_trifold_right_box_title" varchar DEFAULT 'Dönerbox',
  	"version_old_id" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__menu_designs_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_menu_designs_v_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alternative_text" varchar,
  	"only_decoration" boolean DEFAULT false,
  	"waits_for_shop" boolean DEFAULT false,
  	"changed_by" varchar,
  	"old_address" varchar,
  	"old_id" numeric,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "unknown_addresses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"address" varchar NOT NULL,
  	"times" numeric NOT NULL,
  	"first_seen" timestamp(3) with time zone NOT NULL,
  	"last_seen" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"medusa_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar NOT NULL,
  	"to_type" "redirect_target" DEFAULT 'reference' NOT NULL,
  	"to_shop_kind" "redirect_shop_kind",
  	"to_dish" varchar,
  	"to_category" varchar,
  	"to_package" varchar,
  	"to_tag" varchar,
  	"to_term" varchar,
  	"to_url" varchar,
  	"type" "enum_redirects_type" DEFAULT '308',
  	"on" boolean DEFAULT true,
  	"made_by" "enum_redirects_made_by" DEFAULT 'owner' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"articles_id" integer,
  	"topics_id" integer
  );
  
  CREATE TABLE "search" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"priority" numeric,
  	"address" varchar,
  	"summary" varchar,
  	"text" varchar,
  	"topic" varchar,
  	"image" varchar,
  	"changed_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "search_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"articles_id" integer
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_folders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"articles_id" integer,
  	"topics_id" integer,
  	"questions_id" integer,
  	"question_groups_id" integer,
  	"quotes_id" integer,
  	"logos_id" integer,
  	"menus_id" integer,
  	"menu_designs_id" integer,
  	"media_id" integer,
  	"unknown_addresses_id" integer,
  	"users_id" integer,
  	"redirects_id" integer,
  	"search_id" integer,
  	"payload_folders_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "error_pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL,
  	"not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_error_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_not_found_title" varchar DEFAULT 'Deze pagina is op' NOT NULL,
  	"version_not_found_text" varchar DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.' NOT NULL,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "footer" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"newsletter_title" varchar,
  	"newsletter_text" varchar,
  	"newsletter_form" boolean DEFAULT true,
  	"settings_show_logo" boolean DEFAULT false,
  	"settings_show_logos" boolean DEFAULT true,
  	"settings_show_socials" boolean DEFAULT true,
  	"large_logo_id" integer,
  	"_status" "enum_footer_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "footer_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"logos_id" integer
  );
  
  CREATE TABLE "_footer_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_newsletter_title" varchar,
  	"version_newsletter_text" varchar,
  	"version_newsletter_form" boolean DEFAULT true,
  	"version_settings_show_logo" boolean DEFAULT false,
  	"version_settings_show_logos" boolean DEFAULT true,
  	"version_settings_show_socials" boolean DEFAULT true,
  	"version_large_logo_id" integer,
  	"version__status" "enum__footer_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean
  );
  
  CREATE TABLE "_footer_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"logos_id" integer
  );
  
  CREATE TABLE "packages_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar DEFAULT 'Pakketten en maaltijddeals',
  	"text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].',
  	"google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].',
  	"photo_of_package" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_packages_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_title" varchar DEFAULT 'Pakketten en maaltijddeals',
  	"version_text" varchar DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].',
  	"version_google_text" varchar DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].',
  	"version_photo_of_package" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "page_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_id" integer,
  	"menu_id" integer,
  	"shop_id" integer,
  	"about_id" integer,
  	"contact_id" integer,
  	"catering_id" integer,
  	"articles_id" integer,
  	"privacy_id" integer,
  	"cookies_id" integer,
  	"welcome_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_page_links_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_order_id" integer,
  	"version_menu_id" integer,
  	"version_shop_id" integer,
  	"version_about_id" integer,
  	"version_contact_id" integer,
  	"version_catering_id" integer,
  	"version_articles_id" integer,
  	"version_privacy_id" integer,
  	"version_cookies_id" integer,
  	"version_welcome_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "site" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon_id" integer,
  	"social_photo_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_site_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_icon_id" integer,
  	"version_social_photo_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "pages_blocks_accordion_items" ADD CONSTRAINT "pages_blocks_accordion_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_accordion"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_accordion" ADD CONSTRAINT "pages_blocks_accordion_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_accordion" ADD CONSTRAINT "pages_blocks_accordion_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_accordion" ADD CONSTRAINT "pages_blocks_accordion_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_account_dashboard" ADD CONSTRAINT "pages_blocks_account_dashboard_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_bundle" ADD CONSTRAINT "pages_blocks_bundle_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cart" ADD CONSTRAINT "pages_blocks_cart_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD CONSTRAINT "pages_blocks_catering_occasions_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD CONSTRAINT "pages_blocks_catering_occasions_parts_button_page_i_da4fd92a_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_occasions_parts" ADD CONSTRAINT "pages_blocks_catering_occasions_parts_button_articl_89ec0090_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_amounts_portions" ADD CONSTRAINT "pages_blocks_catering_amounts_portions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering_questions_items" ADD CONSTRAINT "pages_blocks_catering_questions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_amounts_article_id_articles_id_fk" FOREIGN KEY ("amounts_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_questions_photo_id_media_id_fk" FOREIGN KEY ("questions_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_questions_button_page_id_pages_id_fk" FOREIGN KEY ("questions_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_reviews_button_page_id_pages_id_fk" FOREIGN KEY ("reviews_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_reviews_button_article_id_articles_id_fk" FOREIGN KEY ("reviews_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_catering" ADD CONSTRAINT "pages_blocks_catering_questions_button_article_id_a_15a7b2d4_fk" FOREIGN KEY ("questions_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_checkout" ADD CONSTRAINT "pages_blocks_checkout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_company_details" ADD CONSTRAINT "pages_blocks_company_details_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_company_details" ADD CONSTRAINT "pages_blocks_company_details_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_company_details" ADD CONSTRAINT "pages_blocks_company_details_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_consent_switches" ADD CONSTRAINT "pages_blocks_consent_switches_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact_questions_items" ADD CONSTRAINT "pages_blocks_contact_questions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_contact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_details_button_page_id_pages_id_fk" FOREIGN KEY ("details_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_details_button_article_id_articles_id_fk" FOREIGN KEY ("details_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_questions_photo_id_media_id_fk" FOREIGN KEY ("questions_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_questions_button_page_id_pages_id_fk" FOREIGN KEY ("questions_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_questions_button_article_id_articles_id_fk" FOREIGN KEY ("questions_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_contact" ADD CONSTRAINT "pages_blocks_contact_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_cookie_list" ADD CONSTRAINT "pages_blocks_cookie_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_counter_items" ADD CONSTRAINT "pages_blocks_counter_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_counter"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_counter" ADD CONSTRAINT "pages_blocks_counter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_form" ADD CONSTRAINT "pages_blocks_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_google_map" ADD CONSTRAINT "pages_blocks_google_map_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_hero_header_compact" ADD CONSTRAINT "pages_blocks_hero_header_compact_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_hero_header_compact" ADD CONSTRAINT "pages_blocks_hero_header_compact_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD CONSTRAINT "pages_blocks_home_shop_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_catering_facts" ADD CONSTRAINT "pages_blocks_home_catering_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_shop_photo_id_media_id_fk" FOREIGN KEY ("shop_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_catering_photo_id_media_id_fk" FOREIGN KEY ("catering_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_catering_button_page_id_pages_id_fk" FOREIGN KEY ("catering_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_catering_button_article_id_articles_id_fk" FOREIGN KEY ("catering_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home" ADD CONSTRAINT "pages_blocks_home_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items" ADD CONSTRAINT "pages_blocks_image_grid_items_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items" ADD CONSTRAINT "pages_blocks_image_grid_items_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items" ADD CONSTRAINT "pages_blocks_image_grid_items_link_article_id_articles_id_fk" FOREIGN KEY ("link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid_items" ADD CONSTRAINT "pages_blocks_image_grid_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_image_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_image_grid" ADD CONSTRAINT "pages_blocks_image_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_knowledge_base" ADD CONSTRAINT "pages_blocks_knowledge_base_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_latest_articles" ADD CONSTRAINT "pages_blocks_latest_articles_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_latest_articles" ADD CONSTRAINT "pages_blocks_latest_articles_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_latest_articles" ADD CONSTRAINT "pages_blocks_latest_articles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_menu_board" ADD CONSTRAINT "pages_blocks_menu_board_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_menu_book_categories" ADD CONSTRAINT "pages_blocks_menu_book_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_menu_book"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_menu_book" ADD CONSTRAINT "pages_blocks_menu_book_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_ordering_facts" ADD CONSTRAINT "pages_blocks_ordering_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_photo_gallery" ADD CONSTRAINT "pages_blocks_photo_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_overview" ADD CONSTRAINT "pages_blocks_product_overview_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_selection" ADD CONSTRAINT "pages_blocks_product_selection_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_selection" ADD CONSTRAINT "pages_blocks_product_selection_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_product_selection" ADD CONSTRAINT "pages_blocks_product_selection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD CONSTRAINT "pages_blocks_shop_hero_buttons_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD CONSTRAINT "pages_blocks_shop_hero_buttons_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero_buttons" ADD CONSTRAINT "pages_blocks_shop_hero_buttons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_shop_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero" ADD CONSTRAINT "pages_blocks_shop_hero_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_shop_hero" ADD CONSTRAINT "pages_blocks_shop_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_slider_quote" ADD CONSTRAINT "pages_blocks_slider_quote_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_slider_quote" ADD CONSTRAINT "pages_blocks_slider_quote_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_slider_quote" ADD CONSTRAINT "pages_blocks_slider_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content_facts" ADD CONSTRAINT "pages_blocks_split_content_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content" ADD CONSTRAINT "pages_blocks_split_content_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content" ADD CONSTRAINT "pages_blocks_split_content_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content" ADD CONSTRAINT "pages_blocks_split_content_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_content" ADD CONSTRAINT "pages_blocks_split_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD CONSTRAINT "pages_blocks_split_icon_parts_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD CONSTRAINT "pages_blocks_split_icon_parts_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD CONSTRAINT "pages_blocks_split_icon_parts_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon_parts" ADD CONSTRAINT "pages_blocks_split_icon_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_split_icon"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_split_icon" ADD CONSTRAINT "pages_blocks_split_icon_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_welcome_offer_benefits" ADD CONSTRAINT "pages_blocks_welcome_offer_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_welcome_offer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_welcome_offer" ADD CONSTRAINT "pages_blocks_welcome_offer_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages" ADD CONSTRAINT "pages_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_texts" ADD CONSTRAINT "pages_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_question_groups_fk" FOREIGN KEY ("question_groups_id") REFERENCES "public"."question_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_questions_fk" FOREIGN KEY ("questions_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion_items" ADD CONSTRAINT "_pages_v_blocks_accordion_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_accordion"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion" ADD CONSTRAINT "_pages_v_blocks_accordion_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion" ADD CONSTRAINT "_pages_v_blocks_accordion_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_accordion" ADD CONSTRAINT "_pages_v_blocks_accordion_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_account_dashboard" ADD CONSTRAINT "_pages_v_blocks_account_dashboard_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_bundle" ADD CONSTRAINT "_pages_v_blocks_bundle_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cart" ADD CONSTRAINT "_pages_v_blocks_cart_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD CONSTRAINT "_pages_v_blocks_catering_occasions_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD CONSTRAINT "_pages_v_blocks_catering_occasions_parts_button_pag_ef10aea6_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_occasions_parts" ADD CONSTRAINT "_pages_v_blocks_catering_occasions_parts_button_art_3712fa4c_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_amounts_portions" ADD CONSTRAINT "_pages_v_blocks_catering_amounts_portions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering_questions_items" ADD CONSTRAINT "_pages_v_blocks_catering_questions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_amounts_article_id_articles_id_fk" FOREIGN KEY ("amounts_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_questions_photo_id_media_id_fk" FOREIGN KEY ("questions_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_questions_button_page_id_pages_id_fk" FOREIGN KEY ("questions_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_reviews_button_page_id_pages_id_fk" FOREIGN KEY ("reviews_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_questions_button_article_i_c96138b0_fk" FOREIGN KEY ("questions_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_catering" ADD CONSTRAINT "_pages_v_blocks_catering_reviews_button_article_id__77991364_fk" FOREIGN KEY ("reviews_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_checkout" ADD CONSTRAINT "_pages_v_blocks_checkout_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_company_details" ADD CONSTRAINT "_pages_v_blocks_company_details_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_company_details" ADD CONSTRAINT "_pages_v_blocks_company_details_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_company_details" ADD CONSTRAINT "_pages_v_blocks_company_details_button_article_id_a_378da79d_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_consent_switches" ADD CONSTRAINT "_pages_v_blocks_consent_switches_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact_questions_items" ADD CONSTRAINT "_pages_v_blocks_contact_questions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_contact"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_details_button_page_id_pages_id_fk" FOREIGN KEY ("details_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_questions_photo_id_media_id_fk" FOREIGN KEY ("questions_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_questions_button_page_id_pages_id_fk" FOREIGN KEY ("questions_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_details_button_article_id_a_1119d474_fk" FOREIGN KEY ("details_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_contact" ADD CONSTRAINT "_pages_v_blocks_contact_questions_button_article_id_6bde1a7d_fk" FOREIGN KEY ("questions_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_cookie_list" ADD CONSTRAINT "_pages_v_blocks_cookie_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_counter_items" ADD CONSTRAINT "_pages_v_blocks_counter_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_counter"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_counter" ADD CONSTRAINT "_pages_v_blocks_counter_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_form" ADD CONSTRAINT "_pages_v_blocks_form_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_google_map" ADD CONSTRAINT "_pages_v_blocks_google_map_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero_header_compact" ADD CONSTRAINT "_pages_v_blocks_hero_header_compact_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_hero_header_compact" ADD CONSTRAINT "_pages_v_blocks_hero_header_compact_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD CONSTRAINT "_pages_v_blocks_home_shop_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_catering_facts" ADD CONSTRAINT "_pages_v_blocks_home_catering_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_home"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_shop_photo_id_media_id_fk" FOREIGN KEY ("shop_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_catering_photo_id_media_id_fk" FOREIGN KEY ("catering_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_catering_button_page_id_pages_id_fk" FOREIGN KEY ("catering_button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_catering_button_article_id_articles_id_fk" FOREIGN KEY ("catering_button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home" ADD CONSTRAINT "_pages_v_blocks_home_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_link_article_id_articles_id_fk" FOREIGN KEY ("link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid_items" ADD CONSTRAINT "_pages_v_blocks_image_grid_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_image_grid"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_image_grid" ADD CONSTRAINT "_pages_v_blocks_image_grid_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_knowledge_base" ADD CONSTRAINT "_pages_v_blocks_knowledge_base_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD CONSTRAINT "_pages_v_blocks_latest_articles_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD CONSTRAINT "_pages_v_blocks_latest_articles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_latest_articles" ADD CONSTRAINT "_pages_v_blocks_latest_articles_button_article_id_a_f6cbf332_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_menu_board" ADD CONSTRAINT "_pages_v_blocks_menu_board_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_menu_book_categories" ADD CONSTRAINT "_pages_v_blocks_menu_book_categories_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_menu_book"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_menu_book" ADD CONSTRAINT "_pages_v_blocks_menu_book_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_ordering_facts" ADD CONSTRAINT "_pages_v_blocks_ordering_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_photo_gallery" ADD CONSTRAINT "_pages_v_blocks_photo_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_overview" ADD CONSTRAINT "_pages_v_blocks_product_overview_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD CONSTRAINT "_pages_v_blocks_product_selection_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD CONSTRAINT "_pages_v_blocks_product_selection_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_product_selection" ADD CONSTRAINT "_pages_v_blocks_product_selection_button_article_id_68140a41_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD CONSTRAINT "_pages_v_blocks_shop_hero_buttons_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD CONSTRAINT "_pages_v_blocks_shop_hero_buttons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_shop_hero"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero_buttons" ADD CONSTRAINT "_pages_v_blocks_shop_hero_buttons_button_article_id_b09f03da_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero" ADD CONSTRAINT "_pages_v_blocks_shop_hero_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_shop_hero" ADD CONSTRAINT "_pages_v_blocks_shop_hero_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD CONSTRAINT "_pages_v_blocks_slider_quote_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD CONSTRAINT "_pages_v_blocks_slider_quote_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_slider_quote" ADD CONSTRAINT "_pages_v_blocks_slider_quote_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content_facts" ADD CONSTRAINT "_pages_v_blocks_split_content_facts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content" ADD CONSTRAINT "_pages_v_blocks_split_content_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content" ADD CONSTRAINT "_pages_v_blocks_split_content_button_article_id_articles_id_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content" ADD CONSTRAINT "_pages_v_blocks_split_content_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_content" ADD CONSTRAINT "_pages_v_blocks_split_content_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_button_page_id_pages_id_fk" FOREIGN KEY ("button_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_split_icon"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon_parts" ADD CONSTRAINT "_pages_v_blocks_split_icon_parts_button_article_id__feb877a6_fk" FOREIGN KEY ("button_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_split_icon" ADD CONSTRAINT "_pages_v_blocks_split_icon_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_welcome_offer_benefits" ADD CONSTRAINT "_pages_v_blocks_welcome_offer_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_welcome_offer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_welcome_offer" ADD CONSTRAINT "_pages_v_blocks_welcome_offer_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_parent_id_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_texts" ADD CONSTRAINT "_pages_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_question_groups_fk" FOREIGN KEY ("question_groups_id") REFERENCES "public"."question_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_questions_fk" FOREIGN KEY ("questions_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v" ADD CONSTRAINT "_articles_v_parent_id_articles_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v" ADD CONSTRAINT "_articles_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_articles_v" ADD CONSTRAINT "_articles_v_version_topic_id_topics_id_fk" FOREIGN KEY ("version_topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "questions" ADD CONSTRAINT "questions_group_id_question_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."question_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_questions_v" ADD CONSTRAINT "_questions_v_parent_id_questions_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_questions_v" ADD CONSTRAINT "_questions_v_version_group_id_question_groups_id_fk" FOREIGN KEY ("version_group_id") REFERENCES "public"."question_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "quotes" ADD CONSTRAINT "quotes_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_quotes_v" ADD CONSTRAINT "_quotes_v_parent_id_quotes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."quotes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_quotes_v" ADD CONSTRAINT "_quotes_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logos" ADD CONSTRAINT "logos_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logos" ADD CONSTRAINT "logos_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logos" ADD CONSTRAINT "logos_link_article_id_articles_id_fk" FOREIGN KEY ("link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_logos_v" ADD CONSTRAINT "_logos_v_parent_id_logos_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."logos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_logos_v" ADD CONSTRAINT "_logos_v_version_picture_id_media_id_fk" FOREIGN KEY ("version_picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_logos_v" ADD CONSTRAINT "_logos_v_version_link_page_id_pages_id_fk" FOREIGN KEY ("version_link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_logos_v" ADD CONSTRAINT "_logos_v_version_link_article_id_articles_id_fk" FOREIGN KEY ("version_link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items_children" ADD CONSTRAINT "menus_items_children_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items_children" ADD CONSTRAINT "menus_items_children_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items_children" ADD CONSTRAINT "menus_items_children_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items_children" ADD CONSTRAINT "menus_items_children_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menus_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_items" ADD CONSTRAINT "menus_items_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items" ADD CONSTRAINT "menus_items_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items" ADD CONSTRAINT "menus_items_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_items" ADD CONSTRAINT "menus_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children" ADD CONSTRAINT "_menus_v_version_items_children_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children" ADD CONSTRAINT "_menus_v_version_items_children_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children" ADD CONSTRAINT "_menus_v_version_items_children_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items_children" ADD CONSTRAINT "_menus_v_version_items_children_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_menus_v_version_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items" ADD CONSTRAINT "_menus_v_version_items_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items" ADD CONSTRAINT "_menus_v_version_items_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items" ADD CONSTRAINT "_menus_v_version_items_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menus_v_version_items" ADD CONSTRAINT "_menus_v_version_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_menus_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menus_v" ADD CONSTRAINT "_menus_v_parent_id_menus_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menus"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menu_designs" ADD CONSTRAINT "menu_designs_classic_classic_background_image_id_media_id_fk" FOREIGN KEY ("classic_classic_background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menu_designs_texts" ADD CONSTRAINT "menu_designs_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menu_designs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_menu_designs_v" ADD CONSTRAINT "_menu_designs_v_parent_id_menu_designs_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menu_designs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menu_designs_v" ADD CONSTRAINT "_menu_designs_v_version_classic_classic_background__cef2c85b_fk" FOREIGN KEY ("version_classic_classic_background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_menu_designs_v_texts" ADD CONSTRAINT "_menu_designs_v_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_menu_designs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "media" ADD CONSTRAINT "media_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders" ADD CONSTRAINT "payload_folders_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_questions_fk" FOREIGN KEY ("questions_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_question_groups_fk" FOREIGN KEY ("question_groups_id") REFERENCES "public"."question_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_quotes_fk" FOREIGN KEY ("quotes_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_logos_fk" FOREIGN KEY ("logos_id") REFERENCES "public"."logos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_menu_designs_fk" FOREIGN KEY ("menu_designs_id") REFERENCES "public"."menu_designs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_unknown_addresses_fk" FOREIGN KEY ("unknown_addresses_id") REFERENCES "public"."unknown_addresses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_search_fk" FOREIGN KEY ("search_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payload_folders_fk" FOREIGN KEY ("payload_folders_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer" ADD CONSTRAINT "footer_large_logo_id_media_id_fk" FOREIGN KEY ("large_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."footer"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "footer_rels" ADD CONSTRAINT "footer_rels_logos_fk" FOREIGN KEY ("logos_id") REFERENCES "public"."logos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_footer_v" ADD CONSTRAINT "_footer_v_version_large_logo_id_media_id_fk" FOREIGN KEY ("version_large_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_footer_v_rels" ADD CONSTRAINT "_footer_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_footer_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_footer_v_rels" ADD CONSTRAINT "_footer_v_rels_logos_fk" FOREIGN KEY ("logos_id") REFERENCES "public"."logos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_order_id_pages_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_menu_id_pages_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_shop_id_pages_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_about_id_pages_id_fk" FOREIGN KEY ("about_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_contact_id_pages_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_catering_id_pages_id_fk" FOREIGN KEY ("catering_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_articles_id_pages_id_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_privacy_id_pages_id_fk" FOREIGN KEY ("privacy_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_cookies_id_pages_id_fk" FOREIGN KEY ("cookies_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_links" ADD CONSTRAINT "page_links_welcome_id_pages_id_fk" FOREIGN KEY ("welcome_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_order_id_pages_id_fk" FOREIGN KEY ("version_order_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_menu_id_pages_id_fk" FOREIGN KEY ("version_menu_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_shop_id_pages_id_fk" FOREIGN KEY ("version_shop_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_about_id_pages_id_fk" FOREIGN KEY ("version_about_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_contact_id_pages_id_fk" FOREIGN KEY ("version_contact_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_catering_id_pages_id_fk" FOREIGN KEY ("version_catering_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_articles_id_pages_id_fk" FOREIGN KEY ("version_articles_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_privacy_id_pages_id_fk" FOREIGN KEY ("version_privacy_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_cookies_id_pages_id_fk" FOREIGN KEY ("version_cookies_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_links_v" ADD CONSTRAINT "_page_links_v_version_welcome_id_pages_id_fk" FOREIGN KEY ("version_welcome_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site" ADD CONSTRAINT "site_icon_id_media_id_fk" FOREIGN KEY ("icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site" ADD CONSTRAINT "site_social_photo_id_media_id_fk" FOREIGN KEY ("social_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_v" ADD CONSTRAINT "_site_v_version_icon_id_media_id_fk" FOREIGN KEY ("version_icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_v" ADD CONSTRAINT "_site_v_version_social_photo_id_media_id_fk" FOREIGN KEY ("version_social_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_accordion_items_order_idx" ON "pages_blocks_accordion_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_accordion_items_parent_id_idx" ON "pages_blocks_accordion_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_accordion_order_idx" ON "pages_blocks_accordion" USING btree ("_order");
  CREATE INDEX "pages_blocks_accordion_parent_id_idx" ON "pages_blocks_accordion" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_accordion_path_idx" ON "pages_blocks_accordion" USING btree ("_path");
  CREATE INDEX "pages_blocks_accordion_button_button_page_idx" ON "pages_blocks_accordion" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_accordion_button_button_article_idx" ON "pages_blocks_accordion" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_account_dashboard_order_idx" ON "pages_blocks_account_dashboard" USING btree ("_order");
  CREATE INDEX "pages_blocks_account_dashboard_parent_id_idx" ON "pages_blocks_account_dashboard" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_account_dashboard_path_idx" ON "pages_blocks_account_dashboard" USING btree ("_path");
  CREATE INDEX "pages_blocks_bundle_order_idx" ON "pages_blocks_bundle" USING btree ("_order");
  CREATE INDEX "pages_blocks_bundle_parent_id_idx" ON "pages_blocks_bundle" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_bundle_path_idx" ON "pages_blocks_bundle" USING btree ("_path");
  CREATE INDEX "pages_blocks_cart_order_idx" ON "pages_blocks_cart" USING btree ("_order");
  CREATE INDEX "pages_blocks_cart_parent_id_idx" ON "pages_blocks_cart" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cart_path_idx" ON "pages_blocks_cart" USING btree ("_path");
  CREATE INDEX "pages_blocks_catering_occasions_parts_order_idx" ON "pages_blocks_catering_occasions_parts" USING btree ("_order");
  CREATE INDEX "pages_blocks_catering_occasions_parts_parent_id_idx" ON "pages_blocks_catering_occasions_parts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_catering_occasions_parts_button_button_page_idx" ON "pages_blocks_catering_occasions_parts" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_catering_occasions_parts_button_button_arti_idx" ON "pages_blocks_catering_occasions_parts" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_catering_amounts_portions_order_idx" ON "pages_blocks_catering_amounts_portions" USING btree ("_order");
  CREATE INDEX "pages_blocks_catering_amounts_portions_parent_id_idx" ON "pages_blocks_catering_amounts_portions" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_catering_questions_items_order_idx" ON "pages_blocks_catering_questions_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_catering_questions_items_parent_id_idx" ON "pages_blocks_catering_questions_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_catering_order_idx" ON "pages_blocks_catering" USING btree ("_order");
  CREATE INDEX "pages_blocks_catering_parent_id_idx" ON "pages_blocks_catering" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_catering_path_idx" ON "pages_blocks_catering" USING btree ("_path");
  CREATE INDEX "pages_blocks_catering_button_button_page_idx" ON "pages_blocks_catering" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_catering_button_button_article_idx" ON "pages_blocks_catering" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_catering_amounts_amounts_article_idx" ON "pages_blocks_catering" USING btree ("amounts_article_id");
  CREATE INDEX "pages_blocks_catering_questions_questions_photo_idx" ON "pages_blocks_catering" USING btree ("questions_photo_id");
  CREATE INDEX "pages_blocks_catering_questions_button_questions_button__idx" ON "pages_blocks_catering" USING btree ("questions_button_page_id");
  CREATE INDEX "pages_blocks_catering_questions_button_questions_butto_1_idx" ON "pages_blocks_catering" USING btree ("questions_button_article_id");
  CREATE INDEX "pages_blocks_catering_reviews_button_reviews_button_page_idx" ON "pages_blocks_catering" USING btree ("reviews_button_page_id");
  CREATE INDEX "pages_blocks_catering_reviews_button_reviews_button_arti_idx" ON "pages_blocks_catering" USING btree ("reviews_button_article_id");
  CREATE INDEX "pages_blocks_checkout_order_idx" ON "pages_blocks_checkout" USING btree ("_order");
  CREATE INDEX "pages_blocks_checkout_parent_id_idx" ON "pages_blocks_checkout" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_checkout_path_idx" ON "pages_blocks_checkout" USING btree ("_path");
  CREATE INDEX "pages_blocks_company_details_order_idx" ON "pages_blocks_company_details" USING btree ("_order");
  CREATE INDEX "pages_blocks_company_details_parent_id_idx" ON "pages_blocks_company_details" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_company_details_path_idx" ON "pages_blocks_company_details" USING btree ("_path");
  CREATE INDEX "pages_blocks_company_details_button_button_page_idx" ON "pages_blocks_company_details" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_company_details_button_button_article_idx" ON "pages_blocks_company_details" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_consent_switches_order_idx" ON "pages_blocks_consent_switches" USING btree ("_order");
  CREATE INDEX "pages_blocks_consent_switches_parent_id_idx" ON "pages_blocks_consent_switches" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_consent_switches_path_idx" ON "pages_blocks_consent_switches" USING btree ("_path");
  CREATE INDEX "pages_blocks_contact_questions_items_order_idx" ON "pages_blocks_contact_questions_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_contact_questions_items_parent_id_idx" ON "pages_blocks_contact_questions_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_contact_order_idx" ON "pages_blocks_contact" USING btree ("_order");
  CREATE INDEX "pages_blocks_contact_parent_id_idx" ON "pages_blocks_contact" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_contact_path_idx" ON "pages_blocks_contact" USING btree ("_path");
  CREATE INDEX "pages_blocks_contact_button_button_page_idx" ON "pages_blocks_contact" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_contact_button_button_article_idx" ON "pages_blocks_contact" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_contact_details_button_details_button_page_idx" ON "pages_blocks_contact" USING btree ("details_button_page_id");
  CREATE INDEX "pages_blocks_contact_details_button_details_button_artic_idx" ON "pages_blocks_contact" USING btree ("details_button_article_id");
  CREATE INDEX "pages_blocks_contact_questions_questions_photo_idx" ON "pages_blocks_contact" USING btree ("questions_photo_id");
  CREATE INDEX "pages_blocks_contact_questions_button_questions_button_p_idx" ON "pages_blocks_contact" USING btree ("questions_button_page_id");
  CREATE INDEX "pages_blocks_contact_questions_button_questions_button_a_idx" ON "pages_blocks_contact" USING btree ("questions_button_article_id");
  CREATE INDEX "pages_blocks_cookie_list_order_idx" ON "pages_blocks_cookie_list" USING btree ("_order");
  CREATE INDEX "pages_blocks_cookie_list_parent_id_idx" ON "pages_blocks_cookie_list" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_cookie_list_path_idx" ON "pages_blocks_cookie_list" USING btree ("_path");
  CREATE INDEX "pages_blocks_counter_items_order_idx" ON "pages_blocks_counter_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_counter_items_parent_id_idx" ON "pages_blocks_counter_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_counter_order_idx" ON "pages_blocks_counter" USING btree ("_order");
  CREATE INDEX "pages_blocks_counter_parent_id_idx" ON "pages_blocks_counter" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_counter_path_idx" ON "pages_blocks_counter" USING btree ("_path");
  CREATE INDEX "pages_blocks_form_order_idx" ON "pages_blocks_form" USING btree ("_order");
  CREATE INDEX "pages_blocks_form_parent_id_idx" ON "pages_blocks_form" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_form_path_idx" ON "pages_blocks_form" USING btree ("_path");
  CREATE INDEX "pages_blocks_google_map_order_idx" ON "pages_blocks_google_map" USING btree ("_order");
  CREATE INDEX "pages_blocks_google_map_parent_id_idx" ON "pages_blocks_google_map" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_google_map_path_idx" ON "pages_blocks_google_map" USING btree ("_path");
  CREATE INDEX "pages_blocks_hero_header_compact_order_idx" ON "pages_blocks_hero_header_compact" USING btree ("_order");
  CREATE INDEX "pages_blocks_hero_header_compact_parent_id_idx" ON "pages_blocks_hero_header_compact" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_hero_header_compact_path_idx" ON "pages_blocks_hero_header_compact" USING btree ("_path");
  CREATE INDEX "pages_blocks_hero_header_compact_photo_idx" ON "pages_blocks_hero_header_compact" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_home_shop_facts_order_idx" ON "pages_blocks_home_shop_facts" USING btree ("_order");
  CREATE INDEX "pages_blocks_home_shop_facts_parent_id_idx" ON "pages_blocks_home_shop_facts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_home_catering_facts_order_idx" ON "pages_blocks_home_catering_facts" USING btree ("_order");
  CREATE INDEX "pages_blocks_home_catering_facts_parent_id_idx" ON "pages_blocks_home_catering_facts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_home_order_idx" ON "pages_blocks_home" USING btree ("_order");
  CREATE INDEX "pages_blocks_home_parent_id_idx" ON "pages_blocks_home" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_home_path_idx" ON "pages_blocks_home" USING btree ("_path");
  CREATE INDEX "pages_blocks_home_shop_shop_photo_idx" ON "pages_blocks_home" USING btree ("shop_photo_id");
  CREATE INDEX "pages_blocks_home_catering_catering_photo_idx" ON "pages_blocks_home" USING btree ("catering_photo_id");
  CREATE INDEX "pages_blocks_home_catering_button_catering_button_page_idx" ON "pages_blocks_home" USING btree ("catering_button_page_id");
  CREATE INDEX "pages_blocks_home_catering_button_catering_button_articl_idx" ON "pages_blocks_home" USING btree ("catering_button_article_id");
  CREATE INDEX "pages_blocks_image_grid_items_order_idx" ON "pages_blocks_image_grid_items" USING btree ("_order");
  CREATE INDEX "pages_blocks_image_grid_items_parent_id_idx" ON "pages_blocks_image_grid_items" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_image_grid_items_photo_idx" ON "pages_blocks_image_grid_items" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_image_grid_items_link_link_page_idx" ON "pages_blocks_image_grid_items" USING btree ("link_page_id");
  CREATE INDEX "pages_blocks_image_grid_items_link_link_article_idx" ON "pages_blocks_image_grid_items" USING btree ("link_article_id");
  CREATE INDEX "pages_blocks_image_grid_order_idx" ON "pages_blocks_image_grid" USING btree ("_order");
  CREATE INDEX "pages_blocks_image_grid_parent_id_idx" ON "pages_blocks_image_grid" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_image_grid_path_idx" ON "pages_blocks_image_grid" USING btree ("_path");
  CREATE INDEX "pages_blocks_knowledge_base_order_idx" ON "pages_blocks_knowledge_base" USING btree ("_order");
  CREATE INDEX "pages_blocks_knowledge_base_parent_id_idx" ON "pages_blocks_knowledge_base" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_knowledge_base_path_idx" ON "pages_blocks_knowledge_base" USING btree ("_path");
  CREATE INDEX "pages_blocks_latest_articles_order_idx" ON "pages_blocks_latest_articles" USING btree ("_order");
  CREATE INDEX "pages_blocks_latest_articles_parent_id_idx" ON "pages_blocks_latest_articles" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_latest_articles_path_idx" ON "pages_blocks_latest_articles" USING btree ("_path");
  CREATE INDEX "pages_blocks_latest_articles_button_button_page_idx" ON "pages_blocks_latest_articles" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_latest_articles_button_button_article_idx" ON "pages_blocks_latest_articles" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_menu_board_order_idx" ON "pages_blocks_menu_board" USING btree ("_order");
  CREATE INDEX "pages_blocks_menu_board_parent_id_idx" ON "pages_blocks_menu_board" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_menu_board_path_idx" ON "pages_blocks_menu_board" USING btree ("_path");
  CREATE INDEX "pages_blocks_menu_book_categories_order_idx" ON "pages_blocks_menu_book_categories" USING btree ("_order");
  CREATE INDEX "pages_blocks_menu_book_categories_parent_id_idx" ON "pages_blocks_menu_book_categories" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_menu_book_order_idx" ON "pages_blocks_menu_book" USING btree ("_order");
  CREATE INDEX "pages_blocks_menu_book_parent_id_idx" ON "pages_blocks_menu_book" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_menu_book_path_idx" ON "pages_blocks_menu_book" USING btree ("_path");
  CREATE INDEX "pages_blocks_ordering_facts_order_idx" ON "pages_blocks_ordering_facts" USING btree ("_order");
  CREATE INDEX "pages_blocks_ordering_facts_parent_id_idx" ON "pages_blocks_ordering_facts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_ordering_facts_path_idx" ON "pages_blocks_ordering_facts" USING btree ("_path");
  CREATE INDEX "pages_blocks_photo_gallery_order_idx" ON "pages_blocks_photo_gallery" USING btree ("_order");
  CREATE INDEX "pages_blocks_photo_gallery_parent_id_idx" ON "pages_blocks_photo_gallery" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_photo_gallery_path_idx" ON "pages_blocks_photo_gallery" USING btree ("_path");
  CREATE INDEX "pages_blocks_product_overview_order_idx" ON "pages_blocks_product_overview" USING btree ("_order");
  CREATE INDEX "pages_blocks_product_overview_parent_id_idx" ON "pages_blocks_product_overview" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_product_overview_path_idx" ON "pages_blocks_product_overview" USING btree ("_path");
  CREATE INDEX "pages_blocks_product_selection_order_idx" ON "pages_blocks_product_selection" USING btree ("_order");
  CREATE INDEX "pages_blocks_product_selection_parent_id_idx" ON "pages_blocks_product_selection" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_product_selection_path_idx" ON "pages_blocks_product_selection" USING btree ("_path");
  CREATE INDEX "pages_blocks_product_selection_button_button_page_idx" ON "pages_blocks_product_selection" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_product_selection_button_button_article_idx" ON "pages_blocks_product_selection" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_shop_hero_buttons_order_idx" ON "pages_blocks_shop_hero_buttons" USING btree ("_order");
  CREATE INDEX "pages_blocks_shop_hero_buttons_parent_id_idx" ON "pages_blocks_shop_hero_buttons" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_shop_hero_buttons_button_button_page_idx" ON "pages_blocks_shop_hero_buttons" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_shop_hero_buttons_button_button_article_idx" ON "pages_blocks_shop_hero_buttons" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_shop_hero_order_idx" ON "pages_blocks_shop_hero" USING btree ("_order");
  CREATE INDEX "pages_blocks_shop_hero_parent_id_idx" ON "pages_blocks_shop_hero" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_shop_hero_path_idx" ON "pages_blocks_shop_hero" USING btree ("_path");
  CREATE INDEX "pages_blocks_shop_hero_photo_idx" ON "pages_blocks_shop_hero" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_slider_quote_order_idx" ON "pages_blocks_slider_quote" USING btree ("_order");
  CREATE INDEX "pages_blocks_slider_quote_parent_id_idx" ON "pages_blocks_slider_quote" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_slider_quote_path_idx" ON "pages_blocks_slider_quote" USING btree ("_path");
  CREATE INDEX "pages_blocks_slider_quote_button_button_page_idx" ON "pages_blocks_slider_quote" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_slider_quote_button_button_article_idx" ON "pages_blocks_slider_quote" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_split_content_facts_order_idx" ON "pages_blocks_split_content_facts" USING btree ("_order");
  CREATE INDEX "pages_blocks_split_content_facts_parent_id_idx" ON "pages_blocks_split_content_facts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_split_content_order_idx" ON "pages_blocks_split_content" USING btree ("_order");
  CREATE INDEX "pages_blocks_split_content_parent_id_idx" ON "pages_blocks_split_content" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_split_content_path_idx" ON "pages_blocks_split_content" USING btree ("_path");
  CREATE INDEX "pages_blocks_split_content_button_button_page_idx" ON "pages_blocks_split_content" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_split_content_button_button_article_idx" ON "pages_blocks_split_content" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_split_content_photo_idx" ON "pages_blocks_split_content" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_split_icon_parts_order_idx" ON "pages_blocks_split_icon_parts" USING btree ("_order");
  CREATE INDEX "pages_blocks_split_icon_parts_parent_id_idx" ON "pages_blocks_split_icon_parts" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_split_icon_parts_photo_idx" ON "pages_blocks_split_icon_parts" USING btree ("photo_id");
  CREATE INDEX "pages_blocks_split_icon_parts_button_button_page_idx" ON "pages_blocks_split_icon_parts" USING btree ("button_page_id");
  CREATE INDEX "pages_blocks_split_icon_parts_button_button_article_idx" ON "pages_blocks_split_icon_parts" USING btree ("button_article_id");
  CREATE INDEX "pages_blocks_split_icon_order_idx" ON "pages_blocks_split_icon" USING btree ("_order");
  CREATE INDEX "pages_blocks_split_icon_parent_id_idx" ON "pages_blocks_split_icon" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_split_icon_path_idx" ON "pages_blocks_split_icon" USING btree ("_path");
  CREATE INDEX "pages_blocks_welcome_offer_benefits_order_idx" ON "pages_blocks_welcome_offer_benefits" USING btree ("_order");
  CREATE INDEX "pages_blocks_welcome_offer_benefits_parent_id_idx" ON "pages_blocks_welcome_offer_benefits" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_welcome_offer_order_idx" ON "pages_blocks_welcome_offer" USING btree ("_order");
  CREATE INDEX "pages_blocks_welcome_offer_parent_id_idx" ON "pages_blocks_welcome_offer" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_welcome_offer_path_idx" ON "pages_blocks_welcome_offer" USING btree ("_path");
  CREATE INDEX "pages__order_idx" ON "pages" USING btree ("_order");
  CREATE INDEX "pages_photo_idx" ON "pages" USING btree ("photo_id");
  CREATE UNIQUE INDEX "pages_address_idx" ON "pages" USING btree ("address");
  CREATE UNIQUE INDEX "pages_old_id_idx" ON "pages" USING btree ("old_id");
  CREATE INDEX "pages_updated_at_idx" ON "pages" USING btree ("updated_at");
  CREATE INDEX "pages_created_at_idx" ON "pages" USING btree ("created_at");
  CREATE INDEX "pages__status_idx" ON "pages" USING btree ("_status");
  CREATE INDEX "pages_texts_order_parent" ON "pages_texts" USING btree ("order","parent_id");
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_question_groups_id_idx" ON "pages_rels" USING btree ("question_groups_id");
  CREATE INDEX "pages_rels_questions_id_idx" ON "pages_rels" USING btree ("questions_id");
  CREATE INDEX "pages_rels_media_id_idx" ON "pages_rels" USING btree ("media_id");
  CREATE INDEX "pages_rels_quotes_id_idx" ON "pages_rels" USING btree ("quotes_id");
  CREATE INDEX "_pages_v_blocks_accordion_items_order_idx" ON "_pages_v_blocks_accordion_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_accordion_items_parent_id_idx" ON "_pages_v_blocks_accordion_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_accordion_order_idx" ON "_pages_v_blocks_accordion" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_accordion_parent_id_idx" ON "_pages_v_blocks_accordion" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_accordion_path_idx" ON "_pages_v_blocks_accordion" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_accordion_button_button_page_idx" ON "_pages_v_blocks_accordion" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_accordion_button_button_article_idx" ON "_pages_v_blocks_accordion" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_account_dashboard_order_idx" ON "_pages_v_blocks_account_dashboard" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_account_dashboard_parent_id_idx" ON "_pages_v_blocks_account_dashboard" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_account_dashboard_path_idx" ON "_pages_v_blocks_account_dashboard" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_bundle_order_idx" ON "_pages_v_blocks_bundle" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_bundle_parent_id_idx" ON "_pages_v_blocks_bundle" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_bundle_path_idx" ON "_pages_v_blocks_bundle" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_cart_order_idx" ON "_pages_v_blocks_cart" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cart_parent_id_idx" ON "_pages_v_blocks_cart" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cart_path_idx" ON "_pages_v_blocks_cart" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_order_idx" ON "_pages_v_blocks_catering_occasions_parts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_parent_id_idx" ON "_pages_v_blocks_catering_occasions_parts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_button_button_p_idx" ON "_pages_v_blocks_catering_occasions_parts" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_catering_occasions_parts_button_button_a_idx" ON "_pages_v_blocks_catering_occasions_parts" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_catering_amounts_portions_order_idx" ON "_pages_v_blocks_catering_amounts_portions" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_catering_amounts_portions_parent_id_idx" ON "_pages_v_blocks_catering_amounts_portions" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_items_order_idx" ON "_pages_v_blocks_catering_questions_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_catering_questions_items_parent_id_idx" ON "_pages_v_blocks_catering_questions_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_order_idx" ON "_pages_v_blocks_catering" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_catering_parent_id_idx" ON "_pages_v_blocks_catering" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_catering_path_idx" ON "_pages_v_blocks_catering" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_catering_button_button_page_idx" ON "_pages_v_blocks_catering" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_catering_button_button_article_idx" ON "_pages_v_blocks_catering" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_catering_amounts_amounts_article_idx" ON "_pages_v_blocks_catering" USING btree ("amounts_article_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_questions_photo_idx" ON "_pages_v_blocks_catering" USING btree ("questions_photo_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_button_questions_butt_idx" ON "_pages_v_blocks_catering" USING btree ("questions_button_page_id");
  CREATE INDEX "_pages_v_blocks_catering_questions_button_questions_bu_1_idx" ON "_pages_v_blocks_catering" USING btree ("questions_button_article_id");
  CREATE INDEX "_pages_v_blocks_catering_reviews_button_reviews_button_p_idx" ON "_pages_v_blocks_catering" USING btree ("reviews_button_page_id");
  CREATE INDEX "_pages_v_blocks_catering_reviews_button_reviews_button_a_idx" ON "_pages_v_blocks_catering" USING btree ("reviews_button_article_id");
  CREATE INDEX "_pages_v_blocks_checkout_order_idx" ON "_pages_v_blocks_checkout" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_checkout_parent_id_idx" ON "_pages_v_blocks_checkout" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_checkout_path_idx" ON "_pages_v_blocks_checkout" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_company_details_order_idx" ON "_pages_v_blocks_company_details" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_company_details_parent_id_idx" ON "_pages_v_blocks_company_details" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_company_details_path_idx" ON "_pages_v_blocks_company_details" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_company_details_button_button_page_idx" ON "_pages_v_blocks_company_details" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_company_details_button_button_article_idx" ON "_pages_v_blocks_company_details" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_consent_switches_order_idx" ON "_pages_v_blocks_consent_switches" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_consent_switches_parent_id_idx" ON "_pages_v_blocks_consent_switches" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_consent_switches_path_idx" ON "_pages_v_blocks_consent_switches" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_contact_questions_items_order_idx" ON "_pages_v_blocks_contact_questions_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_contact_questions_items_parent_id_idx" ON "_pages_v_blocks_contact_questions_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_contact_order_idx" ON "_pages_v_blocks_contact" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_contact_parent_id_idx" ON "_pages_v_blocks_contact" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_contact_path_idx" ON "_pages_v_blocks_contact" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_contact_button_button_page_idx" ON "_pages_v_blocks_contact" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_contact_button_button_article_idx" ON "_pages_v_blocks_contact" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_contact_details_button_details_button_pa_idx" ON "_pages_v_blocks_contact" USING btree ("details_button_page_id");
  CREATE INDEX "_pages_v_blocks_contact_details_button_details_button_ar_idx" ON "_pages_v_blocks_contact" USING btree ("details_button_article_id");
  CREATE INDEX "_pages_v_blocks_contact_questions_questions_photo_idx" ON "_pages_v_blocks_contact" USING btree ("questions_photo_id");
  CREATE INDEX "_pages_v_blocks_contact_questions_button_questions_butto_idx" ON "_pages_v_blocks_contact" USING btree ("questions_button_page_id");
  CREATE INDEX "_pages_v_blocks_contact_questions_button_questions_but_1_idx" ON "_pages_v_blocks_contact" USING btree ("questions_button_article_id");
  CREATE INDEX "_pages_v_blocks_cookie_list_order_idx" ON "_pages_v_blocks_cookie_list" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_cookie_list_parent_id_idx" ON "_pages_v_blocks_cookie_list" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_cookie_list_path_idx" ON "_pages_v_blocks_cookie_list" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_counter_items_order_idx" ON "_pages_v_blocks_counter_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_counter_items_parent_id_idx" ON "_pages_v_blocks_counter_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_counter_order_idx" ON "_pages_v_blocks_counter" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_counter_parent_id_idx" ON "_pages_v_blocks_counter" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_counter_path_idx" ON "_pages_v_blocks_counter" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_form_order_idx" ON "_pages_v_blocks_form" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_form_parent_id_idx" ON "_pages_v_blocks_form" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_form_path_idx" ON "_pages_v_blocks_form" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_google_map_order_idx" ON "_pages_v_blocks_google_map" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_google_map_parent_id_idx" ON "_pages_v_blocks_google_map" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_google_map_path_idx" ON "_pages_v_blocks_google_map" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_hero_header_compact_order_idx" ON "_pages_v_blocks_hero_header_compact" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_hero_header_compact_parent_id_idx" ON "_pages_v_blocks_hero_header_compact" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_hero_header_compact_path_idx" ON "_pages_v_blocks_hero_header_compact" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_hero_header_compact_photo_idx" ON "_pages_v_blocks_hero_header_compact" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_order_idx" ON "_pages_v_blocks_home_shop_facts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_parent_id_idx" ON "_pages_v_blocks_home_shop_facts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_home_catering_facts_order_idx" ON "_pages_v_blocks_home_catering_facts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_home_catering_facts_parent_id_idx" ON "_pages_v_blocks_home_catering_facts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_home_order_idx" ON "_pages_v_blocks_home" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_home_parent_id_idx" ON "_pages_v_blocks_home" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_home_path_idx" ON "_pages_v_blocks_home" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_home_shop_shop_photo_idx" ON "_pages_v_blocks_home" USING btree ("shop_photo_id");
  CREATE INDEX "_pages_v_blocks_home_catering_catering_photo_idx" ON "_pages_v_blocks_home" USING btree ("catering_photo_id");
  CREATE INDEX "_pages_v_blocks_home_catering_button_catering_button_pag_idx" ON "_pages_v_blocks_home" USING btree ("catering_button_page_id");
  CREATE INDEX "_pages_v_blocks_home_catering_button_catering_button_art_idx" ON "_pages_v_blocks_home" USING btree ("catering_button_article_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_order_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_image_grid_items_parent_id_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_photo_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_link_link_page_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("link_page_id");
  CREATE INDEX "_pages_v_blocks_image_grid_items_link_link_article_idx" ON "_pages_v_blocks_image_grid_items" USING btree ("link_article_id");
  CREATE INDEX "_pages_v_blocks_image_grid_order_idx" ON "_pages_v_blocks_image_grid" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_image_grid_parent_id_idx" ON "_pages_v_blocks_image_grid" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_image_grid_path_idx" ON "_pages_v_blocks_image_grid" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_knowledge_base_order_idx" ON "_pages_v_blocks_knowledge_base" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_knowledge_base_parent_id_idx" ON "_pages_v_blocks_knowledge_base" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_knowledge_base_path_idx" ON "_pages_v_blocks_knowledge_base" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_latest_articles_order_idx" ON "_pages_v_blocks_latest_articles" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_latest_articles_parent_id_idx" ON "_pages_v_blocks_latest_articles" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_latest_articles_path_idx" ON "_pages_v_blocks_latest_articles" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_latest_articles_button_button_page_idx" ON "_pages_v_blocks_latest_articles" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_latest_articles_button_button_article_idx" ON "_pages_v_blocks_latest_articles" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_menu_board_order_idx" ON "_pages_v_blocks_menu_board" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_menu_board_parent_id_idx" ON "_pages_v_blocks_menu_board" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_menu_board_path_idx" ON "_pages_v_blocks_menu_board" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_menu_book_categories_order_idx" ON "_pages_v_blocks_menu_book_categories" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_menu_book_categories_parent_id_idx" ON "_pages_v_blocks_menu_book_categories" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_menu_book_order_idx" ON "_pages_v_blocks_menu_book" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_menu_book_parent_id_idx" ON "_pages_v_blocks_menu_book" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_menu_book_path_idx" ON "_pages_v_blocks_menu_book" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_ordering_facts_order_idx" ON "_pages_v_blocks_ordering_facts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_ordering_facts_parent_id_idx" ON "_pages_v_blocks_ordering_facts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_ordering_facts_path_idx" ON "_pages_v_blocks_ordering_facts" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_photo_gallery_order_idx" ON "_pages_v_blocks_photo_gallery" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_photo_gallery_parent_id_idx" ON "_pages_v_blocks_photo_gallery" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_photo_gallery_path_idx" ON "_pages_v_blocks_photo_gallery" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_product_overview_order_idx" ON "_pages_v_blocks_product_overview" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_product_overview_parent_id_idx" ON "_pages_v_blocks_product_overview" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_product_overview_path_idx" ON "_pages_v_blocks_product_overview" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_product_selection_order_idx" ON "_pages_v_blocks_product_selection" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_product_selection_parent_id_idx" ON "_pages_v_blocks_product_selection" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_product_selection_path_idx" ON "_pages_v_blocks_product_selection" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_product_selection_button_button_page_idx" ON "_pages_v_blocks_product_selection" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_product_selection_button_button_article_idx" ON "_pages_v_blocks_product_selection" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_order_idx" ON "_pages_v_blocks_shop_hero_buttons" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_parent_id_idx" ON "_pages_v_blocks_shop_hero_buttons" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_button_button_page_idx" ON "_pages_v_blocks_shop_hero_buttons" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_buttons_button_button_article_idx" ON "_pages_v_blocks_shop_hero_buttons" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_order_idx" ON "_pages_v_blocks_shop_hero" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_shop_hero_parent_id_idx" ON "_pages_v_blocks_shop_hero" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_shop_hero_path_idx" ON "_pages_v_blocks_shop_hero" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_shop_hero_photo_idx" ON "_pages_v_blocks_shop_hero" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_slider_quote_order_idx" ON "_pages_v_blocks_slider_quote" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_slider_quote_parent_id_idx" ON "_pages_v_blocks_slider_quote" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_slider_quote_path_idx" ON "_pages_v_blocks_slider_quote" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_slider_quote_button_button_page_idx" ON "_pages_v_blocks_slider_quote" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_slider_quote_button_button_article_idx" ON "_pages_v_blocks_slider_quote" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_split_content_facts_order_idx" ON "_pages_v_blocks_split_content_facts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_split_content_facts_parent_id_idx" ON "_pages_v_blocks_split_content_facts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_split_content_order_idx" ON "_pages_v_blocks_split_content" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_split_content_parent_id_idx" ON "_pages_v_blocks_split_content" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_split_content_path_idx" ON "_pages_v_blocks_split_content" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_split_content_button_button_page_idx" ON "_pages_v_blocks_split_content" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_split_content_button_button_article_idx" ON "_pages_v_blocks_split_content" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_split_content_photo_idx" ON "_pages_v_blocks_split_content" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_order_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_parent_id_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_photo_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("photo_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_button_button_page_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("button_page_id");
  CREATE INDEX "_pages_v_blocks_split_icon_parts_button_button_article_idx" ON "_pages_v_blocks_split_icon_parts" USING btree ("button_article_id");
  CREATE INDEX "_pages_v_blocks_split_icon_order_idx" ON "_pages_v_blocks_split_icon" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_split_icon_parent_id_idx" ON "_pages_v_blocks_split_icon" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_split_icon_path_idx" ON "_pages_v_blocks_split_icon" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_welcome_offer_benefits_order_idx" ON "_pages_v_blocks_welcome_offer_benefits" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_welcome_offer_benefits_parent_id_idx" ON "_pages_v_blocks_welcome_offer_benefits" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_welcome_offer_order_idx" ON "_pages_v_blocks_welcome_offer" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_welcome_offer_parent_id_idx" ON "_pages_v_blocks_welcome_offer" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_welcome_offer_path_idx" ON "_pages_v_blocks_welcome_offer" USING btree ("_path");
  CREATE INDEX "_pages_v_parent_idx" ON "_pages_v" USING btree ("parent_id");
  CREATE INDEX "_pages_v_version_version__order_idx" ON "_pages_v" USING btree ("version__order");
  CREATE INDEX "_pages_v_version_version_photo_idx" ON "_pages_v" USING btree ("version_photo_id");
  CREATE INDEX "_pages_v_version_version_address_idx" ON "_pages_v" USING btree ("version_address");
  CREATE INDEX "_pages_v_version_version_old_id_idx" ON "_pages_v" USING btree ("version_old_id");
  CREATE INDEX "_pages_v_version_version_updated_at_idx" ON "_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_pages_v_version_version_created_at_idx" ON "_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_pages_v_version_version__status_idx" ON "_pages_v" USING btree ("version__status");
  CREATE INDEX "_pages_v_created_at_idx" ON "_pages_v" USING btree ("created_at");
  CREATE INDEX "_pages_v_updated_at_idx" ON "_pages_v" USING btree ("updated_at");
  CREATE INDEX "_pages_v_latest_idx" ON "_pages_v" USING btree ("latest");
  CREATE INDEX "_pages_v_texts_order_parent" ON "_pages_v_texts" USING btree ("order","parent_id");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_question_groups_id_idx" ON "_pages_v_rels" USING btree ("question_groups_id");
  CREATE INDEX "_pages_v_rels_questions_id_idx" ON "_pages_v_rels" USING btree ("questions_id");
  CREATE INDEX "_pages_v_rels_media_id_idx" ON "_pages_v_rels" USING btree ("media_id");
  CREATE INDEX "_pages_v_rels_quotes_id_idx" ON "_pages_v_rels" USING btree ("quotes_id");
  CREATE INDEX "articles_photo_idx" ON "articles" USING btree ("photo_id");
  CREATE UNIQUE INDEX "articles_address_idx" ON "articles" USING btree ("address");
  CREATE INDEX "articles_topic_idx" ON "articles" USING btree ("topic_id");
  CREATE UNIQUE INDEX "articles_old_id_idx" ON "articles" USING btree ("old_id");
  CREATE INDEX "articles_updated_at_idx" ON "articles" USING btree ("updated_at");
  CREATE INDEX "articles_created_at_idx" ON "articles" USING btree ("created_at");
  CREATE INDEX "articles__status_idx" ON "articles" USING btree ("_status");
  CREATE INDEX "_articles_v_parent_idx" ON "_articles_v" USING btree ("parent_id");
  CREATE INDEX "_articles_v_version_version_photo_idx" ON "_articles_v" USING btree ("version_photo_id");
  CREATE INDEX "_articles_v_version_version_address_idx" ON "_articles_v" USING btree ("version_address");
  CREATE INDEX "_articles_v_version_version_topic_idx" ON "_articles_v" USING btree ("version_topic_id");
  CREATE INDEX "_articles_v_version_version_old_id_idx" ON "_articles_v" USING btree ("version_old_id");
  CREATE INDEX "_articles_v_version_version_updated_at_idx" ON "_articles_v" USING btree ("version_updated_at");
  CREATE INDEX "_articles_v_version_version_created_at_idx" ON "_articles_v" USING btree ("version_created_at");
  CREATE INDEX "_articles_v_version_version__status_idx" ON "_articles_v" USING btree ("version__status");
  CREATE INDEX "_articles_v_created_at_idx" ON "_articles_v" USING btree ("created_at");
  CREATE INDEX "_articles_v_updated_at_idx" ON "_articles_v" USING btree ("updated_at");
  CREATE INDEX "_articles_v_latest_idx" ON "_articles_v" USING btree ("latest");
  CREATE INDEX "topics__order_idx" ON "topics" USING btree ("_order");
  CREATE UNIQUE INDEX "topics_address_idx" ON "topics" USING btree ("address");
  CREATE UNIQUE INDEX "topics_old_id_idx" ON "topics" USING btree ("old_id");
  CREATE INDEX "topics_updated_at_idx" ON "topics" USING btree ("updated_at");
  CREATE INDEX "topics_created_at_idx" ON "topics" USING btree ("created_at");
  CREATE INDEX "questions__order_idx" ON "questions" USING btree ("_order");
  CREATE INDEX "questions_group_idx" ON "questions" USING btree ("group_id");
  CREATE UNIQUE INDEX "questions_old_id_idx" ON "questions" USING btree ("old_id");
  CREATE INDEX "questions_updated_at_idx" ON "questions" USING btree ("updated_at");
  CREATE INDEX "questions_created_at_idx" ON "questions" USING btree ("created_at");
  CREATE INDEX "questions__status_idx" ON "questions" USING btree ("_status");
  CREATE INDEX "_questions_v_parent_idx" ON "_questions_v" USING btree ("parent_id");
  CREATE INDEX "_questions_v_version_version__order_idx" ON "_questions_v" USING btree ("version__order");
  CREATE INDEX "_questions_v_version_version_group_idx" ON "_questions_v" USING btree ("version_group_id");
  CREATE INDEX "_questions_v_version_version_old_id_idx" ON "_questions_v" USING btree ("version_old_id");
  CREATE INDEX "_questions_v_version_version_updated_at_idx" ON "_questions_v" USING btree ("version_updated_at");
  CREATE INDEX "_questions_v_version_version_created_at_idx" ON "_questions_v" USING btree ("version_created_at");
  CREATE INDEX "_questions_v_version_version__status_idx" ON "_questions_v" USING btree ("version__status");
  CREATE INDEX "_questions_v_created_at_idx" ON "_questions_v" USING btree ("created_at");
  CREATE INDEX "_questions_v_updated_at_idx" ON "_questions_v" USING btree ("updated_at");
  CREATE INDEX "_questions_v_latest_idx" ON "_questions_v" USING btree ("latest");
  CREATE INDEX "question_groups__order_idx" ON "question_groups" USING btree ("_order");
  CREATE UNIQUE INDEX "question_groups_old_id_idx" ON "question_groups" USING btree ("old_id");
  CREATE INDEX "question_groups_updated_at_idx" ON "question_groups" USING btree ("updated_at");
  CREATE INDEX "question_groups_created_at_idx" ON "question_groups" USING btree ("created_at");
  CREATE INDEX "quotes__order_idx" ON "quotes" USING btree ("_order");
  CREATE INDEX "quotes_photo_idx" ON "quotes" USING btree ("photo_id");
  CREATE UNIQUE INDEX "quotes_old_id_idx" ON "quotes" USING btree ("old_id");
  CREATE INDEX "quotes_updated_at_idx" ON "quotes" USING btree ("updated_at");
  CREATE INDEX "quotes_created_at_idx" ON "quotes" USING btree ("created_at");
  CREATE INDEX "quotes__status_idx" ON "quotes" USING btree ("_status");
  CREATE INDEX "_quotes_v_parent_idx" ON "_quotes_v" USING btree ("parent_id");
  CREATE INDEX "_quotes_v_version_version__order_idx" ON "_quotes_v" USING btree ("version__order");
  CREATE INDEX "_quotes_v_version_version_photo_idx" ON "_quotes_v" USING btree ("version_photo_id");
  CREATE INDEX "_quotes_v_version_version_old_id_idx" ON "_quotes_v" USING btree ("version_old_id");
  CREATE INDEX "_quotes_v_version_version_updated_at_idx" ON "_quotes_v" USING btree ("version_updated_at");
  CREATE INDEX "_quotes_v_version_version_created_at_idx" ON "_quotes_v" USING btree ("version_created_at");
  CREATE INDEX "_quotes_v_version_version__status_idx" ON "_quotes_v" USING btree ("version__status");
  CREATE INDEX "_quotes_v_created_at_idx" ON "_quotes_v" USING btree ("created_at");
  CREATE INDEX "_quotes_v_updated_at_idx" ON "_quotes_v" USING btree ("updated_at");
  CREATE INDEX "_quotes_v_latest_idx" ON "_quotes_v" USING btree ("latest");
  CREATE INDEX "logos__order_idx" ON "logos" USING btree ("_order");
  CREATE INDEX "logos_picture_idx" ON "logos" USING btree ("picture_id");
  CREATE INDEX "logos_link_link_page_idx" ON "logos" USING btree ("link_page_id");
  CREATE INDEX "logos_link_link_article_idx" ON "logos" USING btree ("link_article_id");
  CREATE UNIQUE INDEX "logos_old_id_idx" ON "logos" USING btree ("old_id");
  CREATE INDEX "logos_updated_at_idx" ON "logos" USING btree ("updated_at");
  CREATE INDEX "logos_created_at_idx" ON "logos" USING btree ("created_at");
  CREATE INDEX "logos__status_idx" ON "logos" USING btree ("_status");
  CREATE INDEX "_logos_v_parent_idx" ON "_logos_v" USING btree ("parent_id");
  CREATE INDEX "_logos_v_version_version__order_idx" ON "_logos_v" USING btree ("version__order");
  CREATE INDEX "_logos_v_version_version_picture_idx" ON "_logos_v" USING btree ("version_picture_id");
  CREATE INDEX "_logos_v_version_link_version_link_page_idx" ON "_logos_v" USING btree ("version_link_page_id");
  CREATE INDEX "_logos_v_version_link_version_link_article_idx" ON "_logos_v" USING btree ("version_link_article_id");
  CREATE INDEX "_logos_v_version_version_old_id_idx" ON "_logos_v" USING btree ("version_old_id");
  CREATE INDEX "_logos_v_version_version_updated_at_idx" ON "_logos_v" USING btree ("version_updated_at");
  CREATE INDEX "_logos_v_version_version_created_at_idx" ON "_logos_v" USING btree ("version_created_at");
  CREATE INDEX "_logos_v_version_version__status_idx" ON "_logos_v" USING btree ("version__status");
  CREATE INDEX "_logos_v_created_at_idx" ON "_logos_v" USING btree ("created_at");
  CREATE INDEX "_logos_v_updated_at_idx" ON "_logos_v" USING btree ("updated_at");
  CREATE INDEX "_logos_v_latest_idx" ON "_logos_v" USING btree ("latest");
  CREATE INDEX "menus_items_children_order_idx" ON "menus_items_children" USING btree ("_order");
  CREATE INDEX "menus_items_children_parent_id_idx" ON "menus_items_children" USING btree ("_parent_id");
  CREATE INDEX "menus_items_children_page_idx" ON "menus_items_children" USING btree ("page_id");
  CREATE INDEX "menus_items_children_article_idx" ON "menus_items_children" USING btree ("article_id");
  CREATE INDEX "menus_items_children_photo_idx" ON "menus_items_children" USING btree ("photo_id");
  CREATE INDEX "menus_items_order_idx" ON "menus_items" USING btree ("_order");
  CREATE INDEX "menus_items_parent_id_idx" ON "menus_items" USING btree ("_parent_id");
  CREATE INDEX "menus_items_page_idx" ON "menus_items" USING btree ("page_id");
  CREATE INDEX "menus_items_article_idx" ON "menus_items" USING btree ("article_id");
  CREATE INDEX "menus_items_photo_idx" ON "menus_items" USING btree ("photo_id");
  CREATE UNIQUE INDEX "menus_place_idx" ON "menus" USING btree ("place");
  CREATE UNIQUE INDEX "menus_old_id_idx" ON "menus" USING btree ("old_id");
  CREATE INDEX "menus_updated_at_idx" ON "menus" USING btree ("updated_at");
  CREATE INDEX "menus_created_at_idx" ON "menus" USING btree ("created_at");
  CREATE INDEX "menus__status_idx" ON "menus" USING btree ("_status");
  CREATE INDEX "_menus_v_version_items_children_order_idx" ON "_menus_v_version_items_children" USING btree ("_order");
  CREATE INDEX "_menus_v_version_items_children_parent_id_idx" ON "_menus_v_version_items_children" USING btree ("_parent_id");
  CREATE INDEX "_menus_v_version_items_children_page_idx" ON "_menus_v_version_items_children" USING btree ("page_id");
  CREATE INDEX "_menus_v_version_items_children_article_idx" ON "_menus_v_version_items_children" USING btree ("article_id");
  CREATE INDEX "_menus_v_version_items_children_photo_idx" ON "_menus_v_version_items_children" USING btree ("photo_id");
  CREATE INDEX "_menus_v_version_items_order_idx" ON "_menus_v_version_items" USING btree ("_order");
  CREATE INDEX "_menus_v_version_items_parent_id_idx" ON "_menus_v_version_items" USING btree ("_parent_id");
  CREATE INDEX "_menus_v_version_items_page_idx" ON "_menus_v_version_items" USING btree ("page_id");
  CREATE INDEX "_menus_v_version_items_article_idx" ON "_menus_v_version_items" USING btree ("article_id");
  CREATE INDEX "_menus_v_version_items_photo_idx" ON "_menus_v_version_items" USING btree ("photo_id");
  CREATE INDEX "_menus_v_parent_idx" ON "_menus_v" USING btree ("parent_id");
  CREATE INDEX "_menus_v_version_version_place_idx" ON "_menus_v" USING btree ("version_place");
  CREATE INDEX "_menus_v_version_version_old_id_idx" ON "_menus_v" USING btree ("version_old_id");
  CREATE INDEX "_menus_v_version_version_updated_at_idx" ON "_menus_v" USING btree ("version_updated_at");
  CREATE INDEX "_menus_v_version_version_created_at_idx" ON "_menus_v" USING btree ("version_created_at");
  CREATE INDEX "_menus_v_version_version__status_idx" ON "_menus_v" USING btree ("version__status");
  CREATE INDEX "_menus_v_created_at_idx" ON "_menus_v" USING btree ("created_at");
  CREATE INDEX "_menus_v_updated_at_idx" ON "_menus_v" USING btree ("updated_at");
  CREATE INDEX "_menus_v_latest_idx" ON "_menus_v" USING btree ("latest");
  CREATE INDEX "menu_designs__order_idx" ON "menu_designs" USING btree ("_order");
  CREATE INDEX "menu_designs_classic_classic_classic_background_image_idx" ON "menu_designs" USING btree ("classic_classic_background_image_id");
  CREATE UNIQUE INDEX "menu_designs_old_id_idx" ON "menu_designs" USING btree ("old_id");
  CREATE INDEX "menu_designs_updated_at_idx" ON "menu_designs" USING btree ("updated_at");
  CREATE INDEX "menu_designs_created_at_idx" ON "menu_designs" USING btree ("created_at");
  CREATE INDEX "menu_designs__status_idx" ON "menu_designs" USING btree ("_status");
  CREATE INDEX "menu_designs_texts_order_parent" ON "menu_designs_texts" USING btree ("order","parent_id");
  CREATE INDEX "_menu_designs_v_parent_idx" ON "_menu_designs_v" USING btree ("parent_id");
  CREATE INDEX "_menu_designs_v_version_version__order_idx" ON "_menu_designs_v" USING btree ("version__order");
  CREATE INDEX "_menu_designs_v_version_classic_version_classic_classic__idx" ON "_menu_designs_v" USING btree ("version_classic_classic_background_image_id");
  CREATE INDEX "_menu_designs_v_version_version_old_id_idx" ON "_menu_designs_v" USING btree ("version_old_id");
  CREATE INDEX "_menu_designs_v_version_version_updated_at_idx" ON "_menu_designs_v" USING btree ("version_updated_at");
  CREATE INDEX "_menu_designs_v_version_version_created_at_idx" ON "_menu_designs_v" USING btree ("version_created_at");
  CREATE INDEX "_menu_designs_v_version_version__status_idx" ON "_menu_designs_v" USING btree ("version__status");
  CREATE INDEX "_menu_designs_v_created_at_idx" ON "_menu_designs_v" USING btree ("created_at");
  CREATE INDEX "_menu_designs_v_updated_at_idx" ON "_menu_designs_v" USING btree ("updated_at");
  CREATE INDEX "_menu_designs_v_latest_idx" ON "_menu_designs_v" USING btree ("latest");
  CREATE INDEX "_menu_designs_v_texts_order_parent" ON "_menu_designs_v_texts" USING btree ("order","parent_id");
  CREATE UNIQUE INDEX "media_old_address_idx" ON "media" USING btree ("old_address");
  CREATE UNIQUE INDEX "media_old_id_idx" ON "media" USING btree ("old_id");
  CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE UNIQUE INDEX "unknown_addresses_address_idx" ON "unknown_addresses" USING btree ("address");
  CREATE INDEX "unknown_addresses_times_idx" ON "unknown_addresses" USING btree ("times");
  CREATE INDEX "unknown_addresses_first_seen_idx" ON "unknown_addresses" USING btree ("first_seen");
  CREATE INDEX "unknown_addresses_last_seen_idx" ON "unknown_addresses" USING btree ("last_seen");
  CREATE INDEX "unknown_addresses_updated_at_idx" ON "unknown_addresses" USING btree ("updated_at");
  CREATE INDEX "unknown_addresses_created_at_idx" ON "unknown_addresses" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_medusa_id_idx" ON "users" USING btree ("medusa_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "redirects" USING btree ("from");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_pages_id_idx" ON "redirects_rels" USING btree ("pages_id");
  CREATE INDEX "redirects_rels_articles_id_idx" ON "redirects_rels" USING btree ("articles_id");
  CREATE INDEX "redirects_rels_topics_id_idx" ON "redirects_rels" USING btree ("topics_id");
  CREATE INDEX "search_updated_at_idx" ON "search" USING btree ("updated_at");
  CREATE INDEX "search_created_at_idx" ON "search" USING btree ("created_at");
  CREATE INDEX "search_rels_order_idx" ON "search_rels" USING btree ("order");
  CREATE INDEX "search_rels_parent_idx" ON "search_rels" USING btree ("parent_id");
  CREATE INDEX "search_rels_path_idx" ON "search_rels" USING btree ("path");
  CREATE INDEX "search_rels_pages_id_idx" ON "search_rels" USING btree ("pages_id");
  CREATE INDEX "search_rels_articles_id_idx" ON "search_rels" USING btree ("articles_id");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_folders_name_idx" ON "payload_folders" USING btree ("name");
  CREATE INDEX "payload_folders_folder_idx" ON "payload_folders" USING btree ("folder_id");
  CREATE INDEX "payload_folders_updated_at_idx" ON "payload_folders" USING btree ("updated_at");
  CREATE INDEX "payload_folders_created_at_idx" ON "payload_folders" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("pages_id");
  CREATE INDEX "payload_locked_documents_rels_articles_id_idx" ON "payload_locked_documents_rels" USING btree ("articles_id");
  CREATE INDEX "payload_locked_documents_rels_topics_id_idx" ON "payload_locked_documents_rels" USING btree ("topics_id");
  CREATE INDEX "payload_locked_documents_rels_questions_id_idx" ON "payload_locked_documents_rels" USING btree ("questions_id");
  CREATE INDEX "payload_locked_documents_rels_question_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("question_groups_id");
  CREATE INDEX "payload_locked_documents_rels_quotes_id_idx" ON "payload_locked_documents_rels" USING btree ("quotes_id");
  CREATE INDEX "payload_locked_documents_rels_logos_id_idx" ON "payload_locked_documents_rels" USING btree ("logos_id");
  CREATE INDEX "payload_locked_documents_rels_menus_id_idx" ON "payload_locked_documents_rels" USING btree ("menus_id");
  CREATE INDEX "payload_locked_documents_rels_menu_designs_id_idx" ON "payload_locked_documents_rels" USING btree ("menu_designs_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_unknown_addresses_id_idx" ON "payload_locked_documents_rels" USING btree ("unknown_addresses_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_locked_documents_rels_search_id_idx" ON "payload_locked_documents_rels" USING btree ("search_id");
  CREATE INDEX "payload_locked_documents_rels_payload_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("payload_folders_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");
  CREATE INDEX "_error_pages_v_created_at_idx" ON "_error_pages_v" USING btree ("created_at");
  CREATE INDEX "_error_pages_v_updated_at_idx" ON "_error_pages_v" USING btree ("updated_at");
  CREATE INDEX "footer_large_logo_idx" ON "footer" USING btree ("large_logo_id");
  CREATE INDEX "footer__status_idx" ON "footer" USING btree ("_status");
  CREATE INDEX "footer_rels_order_idx" ON "footer_rels" USING btree ("order");
  CREATE INDEX "footer_rels_parent_idx" ON "footer_rels" USING btree ("parent_id");
  CREATE INDEX "footer_rels_path_idx" ON "footer_rels" USING btree ("path");
  CREATE INDEX "footer_rels_logos_id_idx" ON "footer_rels" USING btree ("logos_id");
  CREATE INDEX "_footer_v_version_version_large_logo_idx" ON "_footer_v" USING btree ("version_large_logo_id");
  CREATE INDEX "_footer_v_version_version__status_idx" ON "_footer_v" USING btree ("version__status");
  CREATE INDEX "_footer_v_created_at_idx" ON "_footer_v" USING btree ("created_at");
  CREATE INDEX "_footer_v_updated_at_idx" ON "_footer_v" USING btree ("updated_at");
  CREATE INDEX "_footer_v_latest_idx" ON "_footer_v" USING btree ("latest");
  CREATE INDEX "_footer_v_rels_order_idx" ON "_footer_v_rels" USING btree ("order");
  CREATE INDEX "_footer_v_rels_parent_idx" ON "_footer_v_rels" USING btree ("parent_id");
  CREATE INDEX "_footer_v_rels_path_idx" ON "_footer_v_rels" USING btree ("path");
  CREATE INDEX "_footer_v_rels_logos_id_idx" ON "_footer_v_rels" USING btree ("logos_id");
  CREATE INDEX "_packages_page_v_created_at_idx" ON "_packages_page_v" USING btree ("created_at");
  CREATE INDEX "_packages_page_v_updated_at_idx" ON "_packages_page_v" USING btree ("updated_at");
  CREATE INDEX "page_links_order_idx" ON "page_links" USING btree ("order_id");
  CREATE INDEX "page_links_menu_idx" ON "page_links" USING btree ("menu_id");
  CREATE INDEX "page_links_shop_idx" ON "page_links" USING btree ("shop_id");
  CREATE INDEX "page_links_about_idx" ON "page_links" USING btree ("about_id");
  CREATE INDEX "page_links_contact_idx" ON "page_links" USING btree ("contact_id");
  CREATE INDEX "page_links_catering_idx" ON "page_links" USING btree ("catering_id");
  CREATE INDEX "page_links_articles_idx" ON "page_links" USING btree ("articles_id");
  CREATE INDEX "page_links_privacy_idx" ON "page_links" USING btree ("privacy_id");
  CREATE INDEX "page_links_cookies_idx" ON "page_links" USING btree ("cookies_id");
  CREATE INDEX "page_links_welcome_idx" ON "page_links" USING btree ("welcome_id");
  CREATE INDEX "_page_links_v_version_version_order_idx" ON "_page_links_v" USING btree ("version_order_id");
  CREATE INDEX "_page_links_v_version_version_menu_idx" ON "_page_links_v" USING btree ("version_menu_id");
  CREATE INDEX "_page_links_v_version_version_shop_idx" ON "_page_links_v" USING btree ("version_shop_id");
  CREATE INDEX "_page_links_v_version_version_about_idx" ON "_page_links_v" USING btree ("version_about_id");
  CREATE INDEX "_page_links_v_version_version_contact_idx" ON "_page_links_v" USING btree ("version_contact_id");
  CREATE INDEX "_page_links_v_version_version_catering_idx" ON "_page_links_v" USING btree ("version_catering_id");
  CREATE INDEX "_page_links_v_version_version_articles_idx" ON "_page_links_v" USING btree ("version_articles_id");
  CREATE INDEX "_page_links_v_version_version_privacy_idx" ON "_page_links_v" USING btree ("version_privacy_id");
  CREATE INDEX "_page_links_v_version_version_cookies_idx" ON "_page_links_v" USING btree ("version_cookies_id");
  CREATE INDEX "_page_links_v_version_version_welcome_idx" ON "_page_links_v" USING btree ("version_welcome_id");
  CREATE INDEX "_page_links_v_created_at_idx" ON "_page_links_v" USING btree ("created_at");
  CREATE INDEX "_page_links_v_updated_at_idx" ON "_page_links_v" USING btree ("updated_at");
  CREATE INDEX "site_icon_idx" ON "site" USING btree ("icon_id");
  CREATE INDEX "site_social_photo_idx" ON "site" USING btree ("social_photo_id");
  CREATE INDEX "_site_v_version_version_icon_idx" ON "_site_v" USING btree ("version_icon_id");
  CREATE INDEX "_site_v_version_version_social_photo_idx" ON "_site_v" USING btree ("version_social_photo_id");
  CREATE INDEX "_site_v_created_at_idx" ON "_site_v" USING btree ("created_at");
  CREATE INDEX "_site_v_updated_at_idx" ON "_site_v" USING btree ("updated_at");`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_blocks_accordion_items" CASCADE;
  DROP TABLE "pages_blocks_accordion" CASCADE;
  DROP TABLE "pages_blocks_account_dashboard" CASCADE;
  DROP TABLE "pages_blocks_bundle" CASCADE;
  DROP TABLE "pages_blocks_cart" CASCADE;
  DROP TABLE "pages_blocks_catering_occasions_parts" CASCADE;
  DROP TABLE "pages_blocks_catering_amounts_portions" CASCADE;
  DROP TABLE "pages_blocks_catering_questions_items" CASCADE;
  DROP TABLE "pages_blocks_catering" CASCADE;
  DROP TABLE "pages_blocks_checkout" CASCADE;
  DROP TABLE "pages_blocks_company_details" CASCADE;
  DROP TABLE "pages_blocks_consent_switches" CASCADE;
  DROP TABLE "pages_blocks_contact_questions_items" CASCADE;
  DROP TABLE "pages_blocks_contact" CASCADE;
  DROP TABLE "pages_blocks_cookie_list" CASCADE;
  DROP TABLE "pages_blocks_counter_items" CASCADE;
  DROP TABLE "pages_blocks_counter" CASCADE;
  DROP TABLE "pages_blocks_form" CASCADE;
  DROP TABLE "pages_blocks_google_map" CASCADE;
  DROP TABLE "pages_blocks_hero_header_compact" CASCADE;
  DROP TABLE "pages_blocks_home_shop_facts" CASCADE;
  DROP TABLE "pages_blocks_home_catering_facts" CASCADE;
  DROP TABLE "pages_blocks_home" CASCADE;
  DROP TABLE "pages_blocks_image_grid_items" CASCADE;
  DROP TABLE "pages_blocks_image_grid" CASCADE;
  DROP TABLE "pages_blocks_knowledge_base" CASCADE;
  DROP TABLE "pages_blocks_latest_articles" CASCADE;
  DROP TABLE "pages_blocks_menu_board" CASCADE;
  DROP TABLE "pages_blocks_menu_book_categories" CASCADE;
  DROP TABLE "pages_blocks_menu_book" CASCADE;
  DROP TABLE "pages_blocks_ordering_facts" CASCADE;
  DROP TABLE "pages_blocks_photo_gallery" CASCADE;
  DROP TABLE "pages_blocks_product_overview" CASCADE;
  DROP TABLE "pages_blocks_product_selection" CASCADE;
  DROP TABLE "pages_blocks_shop_hero_buttons" CASCADE;
  DROP TABLE "pages_blocks_shop_hero" CASCADE;
  DROP TABLE "pages_blocks_slider_quote" CASCADE;
  DROP TABLE "pages_blocks_split_content_facts" CASCADE;
  DROP TABLE "pages_blocks_split_content" CASCADE;
  DROP TABLE "pages_blocks_split_icon_parts" CASCADE;
  DROP TABLE "pages_blocks_split_icon" CASCADE;
  DROP TABLE "pages_blocks_welcome_offer_benefits" CASCADE;
  DROP TABLE "pages_blocks_welcome_offer" CASCADE;
  DROP TABLE "pages" CASCADE;
  DROP TABLE "pages_texts" CASCADE;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_blocks_accordion_items" CASCADE;
  DROP TABLE "_pages_v_blocks_accordion" CASCADE;
  DROP TABLE "_pages_v_blocks_account_dashboard" CASCADE;
  DROP TABLE "_pages_v_blocks_bundle" CASCADE;
  DROP TABLE "_pages_v_blocks_cart" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_occasions_parts" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_amounts_portions" CASCADE;
  DROP TABLE "_pages_v_blocks_catering_questions_items" CASCADE;
  DROP TABLE "_pages_v_blocks_catering" CASCADE;
  DROP TABLE "_pages_v_blocks_checkout" CASCADE;
  DROP TABLE "_pages_v_blocks_company_details" CASCADE;
  DROP TABLE "_pages_v_blocks_consent_switches" CASCADE;
  DROP TABLE "_pages_v_blocks_contact_questions_items" CASCADE;
  DROP TABLE "_pages_v_blocks_contact" CASCADE;
  DROP TABLE "_pages_v_blocks_cookie_list" CASCADE;
  DROP TABLE "_pages_v_blocks_counter_items" CASCADE;
  DROP TABLE "_pages_v_blocks_counter" CASCADE;
  DROP TABLE "_pages_v_blocks_form" CASCADE;
  DROP TABLE "_pages_v_blocks_google_map" CASCADE;
  DROP TABLE "_pages_v_blocks_hero_header_compact" CASCADE;
  DROP TABLE "_pages_v_blocks_home_shop_facts" CASCADE;
  DROP TABLE "_pages_v_blocks_home_catering_facts" CASCADE;
  DROP TABLE "_pages_v_blocks_home" CASCADE;
  DROP TABLE "_pages_v_blocks_image_grid_items" CASCADE;
  DROP TABLE "_pages_v_blocks_image_grid" CASCADE;
  DROP TABLE "_pages_v_blocks_knowledge_base" CASCADE;
  DROP TABLE "_pages_v_blocks_latest_articles" CASCADE;
  DROP TABLE "_pages_v_blocks_menu_board" CASCADE;
  DROP TABLE "_pages_v_blocks_menu_book_categories" CASCADE;
  DROP TABLE "_pages_v_blocks_menu_book" CASCADE;
  DROP TABLE "_pages_v_blocks_ordering_facts" CASCADE;
  DROP TABLE "_pages_v_blocks_photo_gallery" CASCADE;
  DROP TABLE "_pages_v_blocks_product_overview" CASCADE;
  DROP TABLE "_pages_v_blocks_product_selection" CASCADE;
  DROP TABLE "_pages_v_blocks_shop_hero_buttons" CASCADE;
  DROP TABLE "_pages_v_blocks_shop_hero" CASCADE;
  DROP TABLE "_pages_v_blocks_slider_quote" CASCADE;
  DROP TABLE "_pages_v_blocks_split_content_facts" CASCADE;
  DROP TABLE "_pages_v_blocks_split_content" CASCADE;
  DROP TABLE "_pages_v_blocks_split_icon_parts" CASCADE;
  DROP TABLE "_pages_v_blocks_split_icon" CASCADE;
  DROP TABLE "_pages_v_blocks_welcome_offer_benefits" CASCADE;
  DROP TABLE "_pages_v_blocks_welcome_offer" CASCADE;
  DROP TABLE "_pages_v" CASCADE;
  DROP TABLE "_pages_v_texts" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "articles" CASCADE;
  DROP TABLE "_articles_v" CASCADE;
  DROP TABLE "topics" CASCADE;
  DROP TABLE "questions" CASCADE;
  DROP TABLE "_questions_v" CASCADE;
  DROP TABLE "question_groups" CASCADE;
  DROP TABLE "quotes" CASCADE;
  DROP TABLE "_quotes_v" CASCADE;
  DROP TABLE "logos" CASCADE;
  DROP TABLE "_logos_v" CASCADE;
  DROP TABLE "menus_items_children" CASCADE;
  DROP TABLE "menus_items" CASCADE;
  DROP TABLE "menus" CASCADE;
  DROP TABLE "_menus_v_version_items_children" CASCADE;
  DROP TABLE "_menus_v_version_items" CASCADE;
  DROP TABLE "_menus_v" CASCADE;
  DROP TABLE "menu_designs" CASCADE;
  DROP TABLE "menu_designs_texts" CASCADE;
  DROP TABLE "_menu_designs_v" CASCADE;
  DROP TABLE "_menu_designs_v_texts" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "unknown_addresses" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TABLE "redirects_rels" CASCADE;
  DROP TABLE "search" CASCADE;
  DROP TABLE "search_rels" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_folders" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "error_pages" CASCADE;
  DROP TABLE "_error_pages_v" CASCADE;
  DROP TABLE "footer" CASCADE;
  DROP TABLE "footer_rels" CASCADE;
  DROP TABLE "_footer_v" CASCADE;
  DROP TABLE "_footer_v_rels" CASCADE;
  DROP TABLE "packages_page" CASCADE;
  DROP TABLE "_packages_page_v" CASCADE;
  DROP TABLE "page_links" CASCADE;
  DROP TABLE "_page_links_v" CASCADE;
  DROP TABLE "site" CASCADE;
  DROP TABLE "_site_v" CASCADE;
  DROP TYPE "public"."link_kind";
  DROP TYPE "public"."button_look";
  DROP TYPE "public"."enum_pages_blocks_form_form";
  DROP TYPE "public"."menu_selection_mode";
  DROP TYPE "public"."fact_drawing";
  DROP TYPE "public"."part_drawing";
  DROP TYPE "public"."enum_pages_status";
  DROP TYPE "public"."enum__pages_v_blocks_form_form";
  DROP TYPE "public"."enum__pages_v_version_status";
  DROP TYPE "public"."enum_articles_status";
  DROP TYPE "public"."enum__articles_v_version_status";
  DROP TYPE "public"."enum_questions_status";
  DROP TYPE "public"."enum__questions_v_version_status";
  DROP TYPE "public"."enum_quotes_status";
  DROP TYPE "public"."enum__quotes_v_version_status";
  DROP TYPE "public"."enum_logos_status";
  DROP TYPE "public"."enum__logos_v_version_status";
  DROP TYPE "public"."enum_menus_place";
  DROP TYPE "public"."enum_menus_status";
  DROP TYPE "public"."enum__menus_v_version_place";
  DROP TYPE "public"."enum__menus_v_version_status";
  DROP TYPE "public"."enum_menu_designs_design";
  DROP TYPE "public"."enum_menu_designs_status";
  DROP TYPE "public"."enum__menu_designs_v_version_design";
  DROP TYPE "public"."enum__menu_designs_v_version_status";
  DROP TYPE "public"."redirect_target";
  DROP TYPE "public"."redirect_shop_kind";
  DROP TYPE "public"."enum_redirects_type";
  DROP TYPE "public"."enum_redirects_made_by";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_footer_status";
  DROP TYPE "public"."enum__footer_v_version_status";`);
}
