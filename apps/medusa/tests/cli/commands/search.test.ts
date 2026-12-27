import { Modules } from '@medusajs/framework/utils';
import {
    OWNER_CONFIRMS,
    registerServices,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({
    fillList: vi.fn(),
    putSearchSettings: vi.fn(),
    readSearchList: vi.fn(),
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
    SearchList: { Dishes: 'dishes', Site: 'site' },
}));
vi.mock('~/workflows/search/index-settings', () => ({
    ALGOLIA_OPTIONS: { compounds: [1, 2], settings: {}, synonyms: [1] },
}));
vi.mock('~/workflows/search/put-search-settings', () => ({
    putSearchSettings: calls.putSearchSettings,
}));
vi.mock('~/workflows/search/read-search-list', () => ({
    readSearchList: calls.readSearchList,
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
        calls.putSearchSettings.mockResolvedValue('live_site_v1');
        const { output } = await runCli(
            'search',
            'settings',
            ...OWNER_CONFIRMS,
        );
        expect(output).toContain('live_site_v1');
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
        calls.putSearchSettings.mockResolvedValue(null);
        const { exitCode, output } = await runCli(
            'search',
            'settings',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('staat uit');
    });

    it('only names them with --dry-run', async () => {
        calls.readSearchList.mockResolvedValue('live_site_v1');
        const { output } = await runCli('search', 'settings', '--dry-run');
        expect(output).toContain('1 synoniemen en 2 samengestelde');
        expect(calls.putSearchSettings).not.toHaveBeenCalled();
    });
});

describe('search rebuild', () => {
    it('counts what would be sent with --dry-run', async () => {
        expect((await runCli('search', 'rebuild', '--dry-run')).output).toBe(
            [
                'Eigen zoeklijst: 2 bijwerken, 1 verwijderen.',
                'Zoeklijst bij Algolia: 2 bijwerken, 1 verwijderen.\n',
            ].join('\n'),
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
    it('sends one dish to both lists', async () => {
        await runCli('search', 'sync', '--dish', 'prod_1', ...OWNER_CONFIRMS);
        expect(calls.reindex.mock.calls).toEqual([
            [{ filters: { id: ['prod_1'] }, index: 'dishes' }],
            [{ filters: { id: ['prod_1'] }, index: 'site' }],
        ]);
        expect(calls.sendOutsideCopy).not.toHaveBeenCalled();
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
