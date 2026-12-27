import type { Payload } from 'payload';
import type * as PayloadModule from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { upgradeTables } from '~/content/tools/upgrade-tables';

const { files } = vi.hoisted(() => ({ files: vi.fn() }));

vi.mock('payload', async (importOriginal) => ({
    ...(await importOriginal<typeof PayloadModule>()),
    readMigrationFiles: files,
}));

interface Ran {
    readonly batch: number;
    readonly name: string;
}

let ran: Ran[] | null;
const migrate = vi.fn();

const payload = {
    db: {
        drizzle: {
            execute: async () => ({ rows: [{ exists: ran !== null }] }),
        },
        migrate,
    },
    find: async () => ({ docs: ran ?? [] }),
} as unknown as Payload;

beforeEach(() => {
    ran = null;
    files.mockResolvedValue([{ name: 'first' }, { name: 'second' }]);
    migrate.mockReset();
    migrate.mockImplementation(async () => {
        ran = [
            { batch: 1, name: 'first' },
            { batch: 1, name: 'second' },
        ];
    });
});

describe('changing the tables of Payload', () => {
    it('makes them in an empty database', async () => {
        expect(await upgradeTables(payload)).toEqual([
            '2 van 2 migraties uitgevoerd',
        ]);
    });

    it('changes nothing the second time', async () => {
        await upgradeTables(payload);

        expect(await upgradeTables(payload)).toEqual([
            '0 van 2 migraties uitgevoerd',
        ]);
    });

    it('refuses a database that was made by push, before it changes', async () => {
        ran = [{ batch: -1, name: 'dev' }];

        await expect(upgradeTables(payload)).rejects.toThrow('push');
        expect(migrate).not.toHaveBeenCalled();
    });

    it('fails with the name of a migration that did not run', async () => {
        migrate.mockImplementation(async () => {
            ran = [{ batch: 1, name: 'first' }];
        });

        await expect(upgradeTables(payload)).rejects.toThrow(/: second$/);
    });

    it('fails when there are no migrations at all', async () => {
        files.mockResolvedValue([]);

        await expect(upgradeTables(payload)).rejects.toThrow(
            'geen migraties gevonden',
        );
    });
});
