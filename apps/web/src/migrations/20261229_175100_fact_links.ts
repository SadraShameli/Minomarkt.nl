import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_kind" "link_kind";
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_page_id" integer;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_article_id" integer;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_dish" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_category" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_package" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_file_id" integer;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD COLUMN "link_url" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_kind" "link_kind";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_page_id" integer;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_article_id" integer;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_dish" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_category" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_package" varchar;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_file_id" integer;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD COLUMN "link_url" varchar;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD CONSTRAINT "pages_blocks_home_shop_facts_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD CONSTRAINT "pages_blocks_home_shop_facts_link_article_id_articles_id_fk" FOREIGN KEY ("link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_home_shop_facts" ADD CONSTRAINT "pages_blocks_home_shop_facts_link_file_id_media_id_fk" FOREIGN KEY ("link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD CONSTRAINT "_pages_v_blocks_home_shop_facts_link_page_id_pages_id_fk" FOREIGN KEY ("link_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD CONSTRAINT "_pages_v_blocks_home_shop_facts_link_article_id_articles_id_fk" FOREIGN KEY ("link_article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_home_shop_facts" ADD CONSTRAINT "_pages_v_blocks_home_shop_facts_link_file_id_media_id_fk" FOREIGN KEY ("link_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_blocks_home_shop_facts_link_link_page_idx" ON "pages_blocks_home_shop_facts" USING btree ("link_page_id");
  CREATE INDEX "pages_blocks_home_shop_facts_link_link_article_idx" ON "pages_blocks_home_shop_facts" USING btree ("link_article_id");
  CREATE INDEX "pages_blocks_home_shop_facts_link_link_file_idx" ON "pages_blocks_home_shop_facts" USING btree ("link_file_id");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_link_link_page_idx" ON "_pages_v_blocks_home_shop_facts" USING btree ("link_page_id");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_link_link_article_idx" ON "_pages_v_blocks_home_shop_facts" USING btree ("link_article_id");
  CREATE INDEX "_pages_v_blocks_home_shop_facts_link_link_file_idx" ON "_pages_v_blocks_home_shop_facts" USING btree ("link_file_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_home_shop_facts" DROP CONSTRAINT "pages_blocks_home_shop_facts_link_page_id_pages_id_fk";
  
  ALTER TABLE "pages_blocks_home_shop_facts" DROP CONSTRAINT "pages_blocks_home_shop_facts_link_article_id_articles_id_fk";
  
  ALTER TABLE "pages_blocks_home_shop_facts" DROP CONSTRAINT "pages_blocks_home_shop_facts_link_file_id_media_id_fk";
  
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP CONSTRAINT "_pages_v_blocks_home_shop_facts_link_page_id_pages_id_fk";
  
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP CONSTRAINT "_pages_v_blocks_home_shop_facts_link_article_id_articles_id_fk";
  
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP CONSTRAINT "_pages_v_blocks_home_shop_facts_link_file_id_media_id_fk";
  
  DROP INDEX "pages_blocks_home_shop_facts_link_link_page_idx";
  DROP INDEX "pages_blocks_home_shop_facts_link_link_article_idx";
  DROP INDEX "pages_blocks_home_shop_facts_link_link_file_idx";
  DROP INDEX "_pages_v_blocks_home_shop_facts_link_link_page_idx";
  DROP INDEX "_pages_v_blocks_home_shop_facts_link_link_article_idx";
  DROP INDEX "_pages_v_blocks_home_shop_facts_link_link_file_idx";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_kind";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_page_id";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_article_id";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_dish";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_category";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_package";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_file_id";
  ALTER TABLE "pages_blocks_home_shop_facts" DROP COLUMN "link_url";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_kind";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_page_id";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_article_id";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_dish";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_category";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_package";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_file_id";
  ALTER TABLE "_pages_v_blocks_home_shop_facts" DROP COLUMN "link_url";`)
}
