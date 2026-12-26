import * as migration_20261226_220850_first_tables from './20261226_220850_first_tables';

export const migrations = [
  {
    up: migration_20261226_220850_first_tables.up,
    down: migration_20261226_220850_first_tables.down,
    name: '20261226_220850_first_tables'
  },
];
