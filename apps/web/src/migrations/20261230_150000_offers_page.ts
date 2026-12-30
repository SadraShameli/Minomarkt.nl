import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "offers_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "offers_page_locales" (
  	"title" varchar,
  	"text" varchar,
  	"google_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offers_page_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_offers_page_v_locales" (
  	"version_title" varchar,
  	"version_text" varchar,
  	"version_google_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "offers_page_locales" ADD CONSTRAINT "offers_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offers_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offers_page_v_locales" ADD CONSTRAINT "_offers_page_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offers_page_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "offers_page_locales_locale_parent_id_unique" ON "offers_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offers_page_locales_parent_id_idx" ON "offers_page_locales" USING btree ("_parent_id");
  CREATE INDEX "_offers_page_v_created_at_idx" ON "_offers_page_v" USING btree ("created_at");
  CREATE INDEX "_offers_page_v_updated_at_idx" ON "_offers_page_v" USING btree ("updated_at");
  CREATE UNIQUE INDEX "_offers_page_v_locales_locale_parent_id_unique" ON "_offers_page_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offers_page_v_locales_parent_id_idx" ON "_offers_page_v_locales" USING btree ("_parent_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "offers_page" CASCADE;
  DROP TABLE "offers_page_locales" CASCADE;
  DROP TABLE "_offers_page_v" CASCADE;
  DROP TABLE "_offers_page_v_locales" CASCADE;`)
}
