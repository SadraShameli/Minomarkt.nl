import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_cart_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_checkout_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_knowledge_base_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_latest_articles_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_ordering_facts_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_welcome_offer_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "pages_blocks_home_locales" ALTER COLUMN "articles_title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_cart_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_checkout_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_knowledge_base_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_latest_articles_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_ordering_facts_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_welcome_offer_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "_pages_v_blocks_home_locales" ALTER COLUMN "articles_title" DROP DEFAULT;
  ALTER TABLE "error_pages_locales" ALTER COLUMN "not_found_title" DROP DEFAULT;
  ALTER TABLE "error_pages_locales" ALTER COLUMN "not_found_text" DROP DEFAULT;
  ALTER TABLE "packages_page_locales" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "packages_page_locales" ALTER COLUMN "text" DROP DEFAULT;
  ALTER TABLE "packages_page_locales" ALTER COLUMN "question" DROP DEFAULT;
  ALTER TABLE "packages_page_locales" ALTER COLUMN "google_text" DROP DEFAULT;
  ALTER TABLE "_error_pages_v_locales" ALTER COLUMN "version_not_found_title" DROP DEFAULT;
  ALTER TABLE "_error_pages_v_locales" ALTER COLUMN "version_not_found_text" DROP DEFAULT;
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_title" DROP DEFAULT;
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_text" DROP DEFAULT;
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_question" DROP DEFAULT;
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_google_text" DROP DEFAULT;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_blocks_cart_locales" ALTER COLUMN "title" SET DEFAULT 'Winkelmandje';
  ALTER TABLE "pages_blocks_checkout_locales" ALTER COLUMN "title" SET DEFAULT 'Afrekenen';
  ALTER TABLE "pages_blocks_knowledge_base_locales" ALTER COLUMN "title" SET DEFAULT 'Alle artikelen';
  ALTER TABLE "pages_blocks_latest_articles_locales" ALTER COLUMN "title" SET DEFAULT 'Uit de kennisbank';
  ALTER TABLE "pages_blocks_ordering_facts_locales" ALTER COLUMN "title" SET DEFAULT 'Praktische informatie';
  ALTER TABLE "pages_blocks_welcome_offer_locales" ALTER COLUMN "title" SET DEFAULT 'Welkom bij Mino';
  ALTER TABLE "pages_blocks_home_locales" ALTER COLUMN "articles_title" SET DEFAULT 'Uit de kennisbank';
  ALTER TABLE "_pages_v_blocks_cart_locales" ALTER COLUMN "title" SET DEFAULT 'Winkelmandje';
  ALTER TABLE "_pages_v_blocks_checkout_locales" ALTER COLUMN "title" SET DEFAULT 'Afrekenen';
  ALTER TABLE "_pages_v_blocks_knowledge_base_locales" ALTER COLUMN "title" SET DEFAULT 'Alle artikelen';
  ALTER TABLE "_pages_v_blocks_latest_articles_locales" ALTER COLUMN "title" SET DEFAULT 'Uit de kennisbank';
  ALTER TABLE "_pages_v_blocks_ordering_facts_locales" ALTER COLUMN "title" SET DEFAULT 'Praktische informatie';
  ALTER TABLE "_pages_v_blocks_welcome_offer_locales" ALTER COLUMN "title" SET DEFAULT 'Welkom bij Mino';
  ALTER TABLE "_pages_v_blocks_home_locales" ALTER COLUMN "articles_title" SET DEFAULT 'Uit de kennisbank';
  ALTER TABLE "error_pages_locales" ALTER COLUMN "not_found_title" SET DEFAULT 'Deze pagina is op';
  ALTER TABLE "error_pages_locales" ALTER COLUMN "not_found_text" SET DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.';
  ALTER TABLE "packages_page_locales" ALTER COLUMN "title" SET DEFAULT 'Pakketten en maaltijddeals';
  ALTER TABLE "packages_page_locales" ALTER COLUMN "text" SET DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].';
  ALTER TABLE "packages_page_locales" ALTER COLUMN "question" SET DEFAULT 'Waar heb je trek in?';
  ALTER TABLE "packages_page_locales" ALTER COLUMN "google_text" SET DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].';
  ALTER TABLE "_error_pages_v_locales" ALTER COLUMN "version_not_found_title" SET DEFAULT 'Deze pagina is op';
  ALTER TABLE "_error_pages_v_locales" ALTER COLUMN "version_not_found_text" SET DEFAULT 'Deze pagina bestaat niet of is verhuisd. Zoek een gerecht of kies een categorie.';
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_title" SET DEFAULT 'Pakketten en maaltijddeals';
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_text" SET DEFAULT 'Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in [plaats].';
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_question" SET DEFAULT 'Waar heb je trek in?';
  ALTER TABLE "_packages_page_v_locales" ALTER COLUMN "version_google_text" SET DEFAULT 'Maaltijddeals en pakketten bij [winkel]: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in [plaats].';`)
}
