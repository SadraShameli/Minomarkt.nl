import * as migration_20261227_043059_first_tables from './20261227_043059_first_tables';
import * as migration_20261227_100000_packages_page_question from './20261227_100000_packages_page_question';
import * as migration_20261227_103403_links_to_files from './20261227_103403_links_to_files';
import * as migration_20261227_104025_languages from './20261227_104025_languages';
import * as migration_20261227_110119_persian from './20261227_110119_persian';
import * as migration_20261227_123000_usual_texts from './20261227_123000_usual_texts';
import * as migration_20261227_124100_addresses_per_language from './20261227_124100_addresses_per_language';
import * as migration_20261227_135500_no_redirects from './20261227_135500_no_redirects';
import * as migration_20261227_140600_menu_design_words from './20261227_140600_menu_design_words';
import * as migration_20261229_174806_review_links from './20261229_174806_review_links';
import * as migration_20261229_175000_store_pages from './20261229_175000_store_pages';
import * as migration_20261229_175100_fact_links from './20261229_175100_fact_links';
import * as migration_20261229_180000_privacy_cloudflare from './20261229_180000_privacy_cloudflare';
import * as migration_20261230_090000_privacy_measuring from './20261230_090000_privacy_measuring';
import * as migration_20261230_140000_cookie_measuring from './20261230_140000_cookie_measuring';
import * as migration_20261230_150000_offers_page from './20261230_150000_offers_page';

export const migrations = [
  {
    up: migration_20261227_043059_first_tables.up,
    down: migration_20261227_043059_first_tables.down,
    name: '20261227_043059_first_tables',
  },
  {
    up: migration_20261227_100000_packages_page_question.up,
    down: migration_20261227_100000_packages_page_question.down,
    name: '20261227_100000_packages_page_question',
  },
  {
    up: migration_20261227_103403_links_to_files.up,
    down: migration_20261227_103403_links_to_files.down,
    name: '20261227_103403_links_to_files',
  },
  {
    up: migration_20261227_104025_languages.up,
    down: migration_20261227_104025_languages.down,
    name: '20261227_104025_languages',
  },
  {
    up: migration_20261227_110119_persian.up,
    down: migration_20261227_110119_persian.down,
    name: '20261227_110119_persian',
  },
  {
    up: migration_20261227_123000_usual_texts.up,
    down: migration_20261227_123000_usual_texts.down,
    name: '20261227_123000_usual_texts',
  },
  {
    up: migration_20261227_124100_addresses_per_language.up,
    down: migration_20261227_124100_addresses_per_language.down,
    name: '20261227_124100_addresses_per_language',
  },
  {
    up: migration_20261227_135500_no_redirects.up,
    down: migration_20261227_135500_no_redirects.down,
    name: '20261227_135500_no_redirects',
  },
  {
    up: migration_20261227_140600_menu_design_words.up,
    down: migration_20261227_140600_menu_design_words.down,
    name: '20261227_140600_menu_design_words',
  },
  {
    up: migration_20261229_174806_review_links.up,
    down: migration_20261229_174806_review_links.down,
    name: '20261229_174806_review_links',
  },
  {
    up: migration_20261229_175000_store_pages.up,
    down: migration_20261229_175000_store_pages.down,
    name: '20261229_175000_store_pages',
  },
  {
    up: migration_20261229_175100_fact_links.up,
    down: migration_20261229_175100_fact_links.down,
    name: '20261229_175100_fact_links',
  },
  {
    up: migration_20261229_180000_privacy_cloudflare.up,
    down: migration_20261229_180000_privacy_cloudflare.down,
    name: '20261229_180000_privacy_cloudflare',
  },
  {
    up: migration_20261230_090000_privacy_measuring.up,
    down: migration_20261230_090000_privacy_measuring.down,
    name: '20261230_090000_privacy_measuring',
  },
  {
    up: migration_20261230_140000_cookie_measuring.up,
    down: migration_20261230_140000_cookie_measuring.down,
    name: '20261230_140000_cookie_measuring'
  },
  {
    up: migration_20261230_150000_offers_page.up,
    down: migration_20261230_150000_offers_page.down,
    name: '20261230_150000_offers_page',
  },
];
