import { beforeEach, describe, expect, it, vi } from 'vitest';

import search from '../../../src/scripts/shop/search.ts';
import { contextWith, onlyLook } from './person.ts';

const calls = vi.hoisted(() => ({
    countCompounds: vi.fn(),
    fillList: vi.fn(),
    forgetCompounds: vi.fn(),
    putSearchSettings: vi.fn(),
    readSearchList: vi.fn(),
    refresh: vi.fn(),
    reindex: vi.fn(),
    sendOutsideCopy: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/modules/staff/access/log.ts')
    >()),
    writeLog: calls.writeLog,
}));
vi.mock('../../../src/lib/outside-copy.ts', () => ({
    SendResult: { Closed: 'closed', Done: 'done', Waiting: 'waiting' },
    sendOutsideCopy: calls.sendOutsideCopy,
}));
vi.mock('../../../src/outside-copies/algolia.ts', () => ({
    CHANGED_DOCUMENTS: 'site',
    default: { service: 'algolia' },
}));
vi.mock('../../../src/workflows/search/compounds.ts', () => ({
    countCompounds: calls.countCompounds,
    forgetCompounds: calls.forgetCompounds,
}));
vi.mock('../../../src/workflows/search/count-sales-rank.ts', () => ({
    countSalesRank: () => ({ run: async () => ({ result: { changed: 3 } }) }),
    readRankChanges: async () => ({ changed: 3 }),
}));
vi.mock('../../../src/workflows/search/fill-list.ts', () => ({
    fillList: calls.fillList,
    SearchList: { Dishes: 'dishes', Site: 'site' },
}));
vi.mock('../../../src/workflows/search/index-settings.ts', () => ({
    ALGOLIA_OPTIONS: { compounds: [1, 2], settings: {}, synonyms: [1] },
}));
vi.mock('../../../src/workflows/search/put-search-settings.ts', () => ({
    putSearchSettings: calls.putSearchSettings,
}));
vi.mock('../../../src/workflows/search/read-search-list.ts', () => ({
    readSearchList: calls.readSearchList,
}));
vi.mock('../../../src/workflows/search/refresh-search.ts', () => ({
    refreshSearch: () => ({ run: calls.refresh }),
}));

const { ranking, rebuild, settings, sync } = search.works;
const forget = search.works['forget-compounds'];
const context = contextWith({ resolve: () => ({ reindex: calls.reindex }) });

beforeEach(() => {
    vi.resetAllMocks();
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
        const answer = await settings?.run(context, {});
        expect(answer).toEqual({
            lines: [expect.stringContaining('live_site_v1')],
        });
        expect(calls.reindex).not.toHaveBeenCalled();
        expect(calls.writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({
                result: 'done',
                subject: 'search-settings',
            }),
        );
    });

    it('says that Algolia is off instead of doing nothing', async () => {
        calls.putSearchSettings.mockResolvedValue(null);
        await expect(settings?.run(context, {})).rejects.toThrow('staat uit');
    });

    it('only names them with test', async () => {
        calls.readSearchList.mockResolvedValue('live_site_v1');
        expect(await onlyLook(settings, context, {})).toEqual({
            lines: [expect.stringContaining('1 synoniemen en 2 samengestelde')],
        });
        expect(calls.putSearchSettings).not.toHaveBeenCalled();
    });
});

describe('search rebuild', () => {
    it('counts what would be sent with test', async () => {
        expect(await onlyLook(rebuild, context, {})).toEqual({
            lines: [
                'Eigen zoeklijst: 2 bijwerken, 1 verwijderen.',
                'Zoeklijst bij Algolia: 2 bijwerken, 1 verwijderen.',
            ],
        });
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
        await expect(rebuild?.run(context, {})).rejects.toThrow(
            'niet vervangen: er zijn 1 gevonden, en er staan er nu 90 in',
        );
    });
});

describe('search sync', () => {
    it('sends one dish to both lists', async () => {
        await sync?.run(context, { dish: 'prod_1' });
        expect(calls.reindex.mock.calls).toEqual([
            [{ filters: { id: ['prod_1'] }, index: 'dishes' }],
            [{ filters: { id: ['prod_1'] }, index: 'site' }],
        ]);
        expect(calls.sendOutsideCopy).not.toHaveBeenCalled();
    });

    it('says when Algolia did not take the changes', async () => {
        calls.sendOutsideCopy.mockResolvedValue('waiting');
        await expect(sync?.run(context, {})).rejects.toThrow('outside-copies');
    });

    it('also follows a new ranking', async () => {
        expect(await ranking?.run(context, {})).toEqual({
            lines: [expect.stringContaining('3 gerechten')],
        });
        expect(calls.sendOutsideCopy).toHaveBeenCalledOnce();
    });
});

describe('search forget-compounds', () => {
    it('takes ours out, and only counts them with test', async () => {
        calls.countCompounds.mockResolvedValue(5);
        calls.forgetCompounds.mockResolvedValue(5);
        await onlyLook(forget, context, {});
        expect(calls.forgetCompounds).not.toHaveBeenCalled();
        expect(await forget?.run(context, {})).toEqual({
            lines: ['5 samengestelde woorden zijn uit Algolia gehaald.'],
        });
    });
});
