import { Modules } from '@medusajs/framework/utils';
import {
    OWNER_CONFIRMS,
    registerServices,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LIST_NAMES } from '~/cli/commands/search/lists';
import { SEARCH_LISTS } from '~/workflows/search/search-lists';

const calls = vi.hoisted(() => ({
    fillList: vi.fn(),
    forgetFingerprint: vi.fn(),
    putSearchSettings: vi.fn(),
    readSearchLists: vi.fn(),
    refresh: vi.fn(),
    reindex: vi.fn(),
    sendOutsideCopy: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/lib/outside-copy', () => ({
    SendResult: { Closed: 'closed', Done: 'done', Waiting: 'waiting' },
    forgetFingerprint: calls.forgetFingerprint,
    sendOutsideCopy: calls.sendOutsideCopy,
}));
vi.mock('~/integrations/algolia', () => ({
    CHANGED_DOCUMENTS: 'site',
    default: { service: 'algolia' },
}));
vi.mock('~/workflows/search/count-sales-rank', () => ({
    countSalesRank: () => ({ run: async () => ({ result: { changed: 3 } }) }),
    readRankChanges: async () => ({ changed: 3 }),
}));
vi.mock('~/workflows/search/fill-list', () => ({
    fillList: calls.fillList,
    withOneReading: (_scope: unknown, work: () => Promise<unknown>) => work(),
}));
vi.mock('~/workflows/search/index-settings', () => ({
    algoliaOptionsFor: () => ({
        compounds: [1, 2],
        settings: {},
        synonyms: [1],
    }),
}));
vi.mock('~/workflows/search/put-search-settings', () => ({
    putSearchSettings: calls.putSearchSettings,
}));
vi.mock('~/workflows/search/read-search-lists', () => ({
    readSearchLists: calls.readSearchLists,
}));
vi.mock('~/workflows/search/refresh-search', () => ({
    refreshSearch: () => ({ run: calls.refresh }),
}));

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    registerServices({ [Modules.SEARCH]: { reindex: calls.reindex } });
    calls.sendOutsideCopy.mockResolvedValue('done');
    calls.fillList.mockImplementation(async function* fill() {
        yield [
            { action: 'upsert', documents: [{ id: 'a' }, { id: 'b' }] },
            { action: 'delete', filters: { id: ['c'] } },
        ];
    });
});

describe('search settings', () => {
    it('puts them in place without touching a dish', async () => {
        calls.putSearchSettings.mockResolvedValue([
            'minomarkt_live_site_v1',
            'minomarkt_live_site_tr_v1',
        ]);
        const { output } = await runCli(
            'search',
            'settings',
            ...OWNER_CONFIRMS,
        );
        expect(output).toContain(
            'minomarkt_live_site_v1, minomarkt_live_site_tr_v1',
        );
        expect(calls.reindex).not.toHaveBeenCalled();
        expect(calls.writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({
                result: 'done',
                subject: 'search-settings',
            }),
        );
    });

    it('says that Algolia is off instead of doing nothing', async () => {
        calls.putSearchSettings.mockResolvedValue([]);
        const { exitCode, output } = await runCli(
            'search',
            'settings',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('staat uit');
    });

    it('only names them with --dry-run', async () => {
        calls.readSearchLists.mockResolvedValue({
            nl: 'minomarkt_live_site_v1',
        });
        const { output } = await runCli('search', 'settings', '--dry-run');
        expect(output).toContain('1 synoniemen en 2 samengestelde');
        expect(calls.putSearchSettings).not.toHaveBeenCalled();
    });
});

describe('search rebuild', () => {
    it('counts what would be sent with --dry-run', async () => {
        expect((await runCli('search', 'rebuild', '--dry-run')).output).toBe(
            `${SEARCH_LISTS.map(
                (list) => `${LIST_NAMES[list]}: 2 bijwerken, 1 verwijderen.`,
            ).join('\n')}\n`,
        );
        expect(calls.refresh).not.toHaveBeenCalled();
    });

    it('fails when a list was kept because too much would go', async () => {
        calls.refresh.mockResolvedValue({
            result: {
                failed: [],
                rebuilt: ['dishes'],
                refused: [{ found: 1, list: 'site', present: 90 }],
            },
        });
        const { exitCode, output } = await runCli(
            'search',
            'rebuild',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain(
            'niet vervangen: er zijn 1 gevonden, en er staan er nu 90 in',
        );
    });
});

describe('search sync', () => {
    it('sends one dish to every list', async () => {
        await runCli('search', 'sync', '--dish', 'prod_1', ...OWNER_CONFIRMS);
        expect(calls.reindex.mock.calls).toEqual(
            SEARCH_LISTS.map((index) => [
                { filters: { id: ['prod_1'] }, index },
            ]),
        );
        expect(calls.sendOutsideCopy).not.toHaveBeenCalled();
    });

    it('compares with Algolia also when nothing changed since', async () => {
        calls.sendOutsideCopy.mockResolvedValue('done');
        await runCli('search', 'sync', ...OWNER_CONFIRMS);
        expect(calls.forgetFingerprint).toHaveBeenCalledWith(
            expect.anything(),
            { service: 'algolia', subject: 'site' },
        );
        expect(
            calls.forgetFingerprint.mock.invocationCallOrder[0],
        ).toBeLessThan(calls.sendOutsideCopy.mock.invocationCallOrder[0] ?? 0);
    });

    it('says when Algolia did not take the changes', async () => {
        calls.sendOutsideCopy.mockResolvedValue('waiting');
        const { exitCode, output } = await runCli(
            'search',
            'sync',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('outside-copies');
    });

    it('also follows a new ranking', async () => {
        const { output } = await runCli('search', 'ranking', ...OWNER_CONFIRMS);
        expect(output).toContain('3 gerechten');
        expect(calls.sendOutsideCopy).toHaveBeenCalledOnce();
    });
});
