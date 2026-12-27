import * as migration_20261227_043059_first_tables from './20261227_043059_first_tables';
import * as migration_20261227_102212_languages from './20261227_102212_languages';

export const migrations = [
  {
    up: migration_20261227_043059_first_tables.up,
    down: migration_20261227_043059_first_tables.down,
    name: '20261227_043059_first_tables',
  },
  {
    up: migration_20261227_102212_languages.up,
    down: migration_20261227_102212_languages.down,
    name: '20261227_102212_languages'
  },
];
