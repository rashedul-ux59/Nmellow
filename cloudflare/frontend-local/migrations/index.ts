import * as migration_20261210_161533_initial from './20261210_161533_initial';

export const migrations = [
  {
    up: migration_20261210_161533_initial.up,
    down: migration_20261210_161533_initial.down,
    name: '20261210_161533_initial'
  },
];
