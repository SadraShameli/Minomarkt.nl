import * as migration_20261226_220850_first_tables from './20261226_220850_first_tables';
import * as migration_20261226_221435_earlier_photos_and_menu_drafts from './20261226_221435_earlier_photos_and_menu_drafts';
import * as migration_20261226_224159_clock_drawing from './20261226_224159_clock_drawing';
import * as migration_20261226_234741_search_choices_and_redirects from './20261226_234741_search_choices_and_redirects';
import * as migration_20261227_000526_footer_logo from './20261227_000526_footer_logo';
import * as migration_20261227_180000_without_old_numbers from './20261227_180000_without_old_numbers';

export const migrations = [
  {
    up: migration_20261226_220850_first_tables.up,
    down: migration_20261226_220850_first_tables.down,
    name: '20261226_220850_first_tables',
  },
  {
    up: migration_20261226_221435_earlier_photos_and_menu_drafts.up,
    down: migration_20261226_221435_earlier_photos_and_menu_drafts.down,
    name: '20261226_221435_earlier_photos_and_menu_drafts',
  },
  {
    up: migration_20261226_224159_clock_drawing.up,
    down: migration_20261226_224159_clock_drawing.down,
    name: '20261226_224159_clock_drawing',
  },
  {
    up: migration_20261226_234741_search_choices_and_redirects.up,
    down: migration_20261226_234741_search_choices_and_redirects.down,
    name: '20261226_234741_search_choices_and_redirects',
  },
  {
    up: migration_20261227_000526_footer_logo.up,
    down: migration_20261227_000526_footer_logo.down,
    name: '20261227_000526_footer_logo',
  },
  {
    up: migration_20261227_180000_without_old_numbers.up,
    down: migration_20261227_180000_without_old_numbers.down,
    name: '20261227_180000_without_old_numbers'
  },
];
