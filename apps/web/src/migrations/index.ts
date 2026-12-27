import * as migration_20261227_043059_first_tables from './20261227_043059_first_tables';
import * as migration_20261227_120000_packages_page_question from './20261227_120000_packages_page_question';
import * as migration_20261227_130000_languages from './20261227_130000_languages';

export const migrations = [
  {
    up: migration_20261227_043059_first_tables.up,
    down: migration_20261227_043059_first_tables.down,
    name: '20261227_043059_first_tables',
  },
  {
    up: migration_20261227_120000_packages_page_question.up,
    down: migration_20261227_120000_packages_page_question.down,
    name: '20261227_120000_packages_page_question'
  },
  {
    up: migration_20261227_130000_languages.up,
    down: migration_20261227_130000_languages.down,
    name: '20261227_130000_languages'
  },
];
