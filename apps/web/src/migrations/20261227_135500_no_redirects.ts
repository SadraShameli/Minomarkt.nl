import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_unknown_addresses_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_redirects_fk";
  DROP INDEX "payload_locked_documents_rels_unknown_addresses_id_idx";
  DROP INDEX "payload_locked_documents_rels_redirects_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "unknown_addresses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "redirects_id";
  DROP TABLE "unknown_addresses" CASCADE;
  DROP TABLE "redirects_rels" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TYPE "public"."redirect_target";
  DROP TYPE "public"."redirect_shop_kind";
  DROP TYPE "public"."enum_redirects_type";
  DROP TYPE "public"."enum_redirects_made_by";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."redirect_target" AS ENUM('reference', 'shop', 'custom', 'gone');
  CREATE TYPE "public"."redirect_shop_kind" AS ENUM('dish', 'category', 'package', 'tag', 'term');
  CREATE TYPE "public"."enum_redirects_type" AS ENUM('308', '307');
  CREATE TYPE "public"."enum_redirects_made_by" AS ENUM('owner', 'itself');
  CREATE TABLE "unknown_addresses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"address" varchar NOT NULL,
  	"times" numeric NOT NULL,
  	"first_seen" timestamp(3) with time zone NOT NULL,
  	"last_seen" timestamp(3) with time zone NOT NULL,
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
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "unknown_addresses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "redirects_id" integer;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_articles_fk" FOREIGN KEY ("articles_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_topics_fk" FOREIGN KEY ("topics_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "unknown_addresses_address_idx" ON "unknown_addresses" USING btree ("address");
  CREATE INDEX "unknown_addresses_times_idx" ON "unknown_addresses" USING btree ("times");
  CREATE INDEX "unknown_addresses_first_seen_idx" ON "unknown_addresses" USING btree ("first_seen");
  CREATE INDEX "unknown_addresses_last_seen_idx" ON "unknown_addresses" USING btree ("last_seen");
  CREATE INDEX "unknown_addresses_updated_at_idx" ON "unknown_addresses" USING btree ("updated_at");
  CREATE INDEX "unknown_addresses_created_at_idx" ON "unknown_addresses" USING btree ("created_at");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "redirects" USING btree ("from");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_pages_id_idx" ON "redirects_rels" USING btree ("pages_id");
  CREATE INDEX "redirects_rels_articles_id_idx" ON "redirects_rels" USING btree ("articles_id");
  CREATE INDEX "redirects_rels_topics_id_idx" ON "redirects_rels" USING btree ("topics_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_unknown_addresses_fk" FOREIGN KEY ("unknown_addresses_id") REFERENCES "public"."unknown_addresses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_unknown_addresses_id_idx" ON "payload_locked_documents_rels" USING btree ("unknown_addresses_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");`)
}
