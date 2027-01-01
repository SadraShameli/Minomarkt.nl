import type { ResolvedSearchIndexDefinition } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { Locale } from '@minomarkt/shared/values/locale';
import type {
    BatchDictionaryEntriesProps,
    DictionaryEntry,
} from 'algoliasearch';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AlgoliaService } from '~/modules/algolia/service';
import { algoliaOptionsFor } from '~/workflows/search/index-settings';

const ALGOLIA_OPTIONS = algoliaOptionsFor(Locale.Dutch);
const LIST = 'minomarkt_test_site_v1';
const LIVE_LIST = 'minomarkt_live_site_v1';
const TASK = { taskID: 7 };

const { algoliasearch, readKey, readSettings } = vi.hoisted(() => ({
    algoliasearch: vi.fn(),
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('algoliasearch', () => ({ algoliasearch }));

vi.mock('~/modules/system/settings/read', () => ({
    readKey,
    readSettings,
}));

function makeClient() {
    return {
        batchDictionaryEntries: vi.fn(
            async (_change: BatchDictionaryEntriesProps) => ({ taskID: 9 }),
        ),
        browse: vi.fn<() => Promise<unknown>>(),
        clearObjects: vi.fn(async () => TASK),
        deleteIndex: vi.fn(async () => TASK),
        deleteObjects: vi.fn(async () => [TASK]),
        listIndices: vi.fn(async () => ({
            items: [
                { name: LIST, entries: 12 },
                { name: 'minomarkt_testing_site_v1', entries: 3 },
                { name: 'old_shop', entries: 40 },
            ],
        })),
        saveObjects: vi.fn(async () => [{ taskID: 6 }, TASK]),
        saveSynonyms: vi.fn(async () => ({ taskID: 2 })),
        customPost: vi.fn(
            async (): Promise<{
                hits: DictionaryEntry[];
                nbPages: number;
            }> => ({ hits: [], nbPages: 0 }),
        ),
        searchSingleIndex: vi.fn(async () => ({
            hits: [
                {
                    objectID: 'prod_1',
                    title: 'Kipshoarma',
                    _highlightResult: {},
                },
            ],
            nbHits: 31,
        })),
        setSettings: vi.fn(async () => ({ taskID: 1 })),
        waitForTask: vi.fn(async () => ({ status: 'published' })),
    };
}

let client: ReturnType<typeof makeClient>;

function makeProvider(prefix = 'minomarkt_test'): AlgoliaService {
    return new AlgoliaService({}, { index_prefix: prefix });
}

function makeDefinition(name = LIST): ResolvedSearchIndexDefinition {
    return {
        name: 'site',
        entity: 'product',
        primary_key: 'id',
        provider: 'algolia',
        definition_hash: 'invented',
        physical_name: name,
        fields: { id: { type: 'keyword' }, title: { type: 'text' } },
        settings: { provider_options: { algolia: ALGOLIA_OPTIONS } },
        seed: async function* () {
            yield* [];
        },
    };
}

function makeQuery(name = LIST) {
    return {
        index: makeDefinition(name),
        attributes_to_retrieve: ['id', 'title'],
        q: 'kip',
        pagination: { skip: 10, take: 5 },
        search_options: {},
    };
}

function refusal(status: number): Error {
    return Object.assign(new Error('Refused'), { status });
}

function callAll(provider: AlgoliaService, name = LIST) {
    return [
        provider.upsertIndex({ index: makeDefinition(name) }),
        provider.upsertDocuments({
            index: name,
            definition: makeDefinition(name),
            documents: [{ id: 'prod_1' }],
        }),
        provider.deleteDocuments({ index: name, filters: { id: 'prod_1' } }),
        provider.clearIndex({ index: name }),
        provider.deleteIndex({ index: name }),
        provider.waitForTask({ id: '7', index: name, status: 'enqueued' }),
    ];
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
    client = makeClient();
    algoliasearch.mockReset().mockReturnValue(client);
    readKey.mockReset().mockResolvedValue({ ok: true, value: 'invented' });
    readSettings
        .mockReset()
        .mockResolvedValue({ enabled: true, appId: 'APP', searchKey: '' });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('making a list', () => {
    it('sets settings and synonyms, without waiting for a busy Algolia', async () => {
        await expect(
            makeProvider().upsertIndex({ index: makeDefinition() }),
        ).resolves.toEqual({ index: LIST, status: 'succeeded' });
        expect(client.setSettings).toHaveBeenCalledWith({
            indexName: LIST,
            indexSettings: ALGOLIA_OPTIONS.settings,
        });
        expect(client.saveSynonyms).toHaveBeenCalledWith({
            indexName: LIST,
            synonymHit: ALGOLIA_OPTIONS.synonyms,
            replaceExistingSynonyms: true,
        });
        expect(client.waitForTask).not.toHaveBeenCalled();
    });

    it('leaves the dictionary alone in the mode test', async () => {
        await makeProvider().upsertIndex({ index: makeDefinition() });
        expect(client.customPost).not.toHaveBeenCalled();
        expect(client.batchDictionaryEntries).not.toHaveBeenCalled();
    });

    it('stops when Algolia refuses the settings', async () => {
        client.setSettings.mockRejectedValue(refusal(403));
        await expect(
            makeProvider().upsertIndex({ index: makeDefinition() }),
        ).rejects.toThrow('Refused');
    });

    it('stops at a definition without our settings', async () => {
        await expect(
            makeProvider().upsertIndex({
                index: { ...makeDefinition(), settings: {} },
            }),
        ).rejects.toThrow();
    });
});

describe('the dictionary of compound words', () => {
    const theirs = {
        objectID: 'someone-else',
        word: 'kipshoarma',
        decomposition: ['kipshoarma'],
    };
    const same = {
        objectID: 'mino-kipshoarma',
        word: 'kipshoarma',
        decomposition: ['kip', 'shoarma'],
    };
    const changed = {
        objectID: 'mino-kipburger',
        word: 'kipburger',
        decomposition: ['kipburger'],
    };
    const gone = {
        objectID: 'mino-gone',
        word: 'gone',
        decomposition: ['gone'],
    };

    beforeEach(() => {
        vi.stubEnv('SHOP_MODE', 'live');
        client.customPost
            .mockResolvedValueOnce({ hits: [theirs, same], nbPages: 2 })
            .mockResolvedValueOnce({ hits: [changed, gone], nbPages: 2 });
    });

    function changesOf() {
        return client.batchDictionaryEntries.mock.calls.flatMap(
            ([{ batchDictionaryEntriesParams }]) => [
                batchDictionaryEntriesParams,
            ],
        );
    }

    it('gets what is new or changed, and loses what is gone', async () => {
        await makeProvider('minomarkt_live').upsertIndex({
            index: makeDefinition(LIVE_LIST),
        });
        const [params] = changesOf();
        const ids = params?.requests.map(
            ({ action, body }) => `${action} ${body.objectID}`,
        );
        expect(ids).toContain('deleteEntry mino-gone');
        expect(ids).toContain('addEntry mino-kipburger');
        expect(ids).not.toContain('addEntry mino-kipshoarma');
        expect(ids?.every((id) => id.includes(' mino-'))).toBe(true);
        expect(params).not.toHaveProperty('clearExistingDictionaryEntries');
    });
});

describe('writing', () => {
    it('saves documents under their own id', async () => {
        await expect(
            makeProvider().upsertDocuments({
                index: LIST,
                definition: makeDefinition(),
                documents: [{ id: 'prod_1', title: 'Kipshoarma' }],
            }),
        ).resolves.toEqual({ id: '7', index: LIST, status: 'enqueued' });
        expect(client.saveObjects).toHaveBeenCalledWith({
            indexName: LIST,
            objects: [{ objectID: 'prod_1', title: 'Kipshoarma' }],
        });
    });

    it('is done at once when there was nothing to send', async () => {
        client.saveObjects.mockResolvedValue([]);
        await expect(
            makeProvider().upsertDocuments({
                index: LIST,
                definition: makeDefinition(),
                documents: [],
            }),
        ).resolves.toEqual({ index: LIST, status: 'succeeded' });
    });

    it.each([
        ['one id', 'prod_1', ['prod_1']],
        ['a list', ['prod_1', 'page:2'], ['prod_1', 'page:2']],
        ['a list in $in', { $in: ['prod_1'] }, ['prod_1']],
    ])('deletes by %s', async (_name, id, objectIDs) => {
        await makeProvider().deleteDocuments({ index: LIST, filters: { id } });
        expect(client.deleteObjects).toHaveBeenCalledWith({
            indexName: LIST,
            objectIDs,
        });
    });

    it.each([
        ['another field', { group: 'pages' }],
        ['an id and another field', { id: 'prod_1', group: 'pages' }],
        ['nothing', {}],
    ])('refuses to delete by %s', async (_name, filters) => {
        await expect(
            makeProvider().deleteDocuments({ index: LIST, filters }),
        ).rejects.toThrow('only by id');
        expect(client.deleteObjects).not.toHaveBeenCalled();
    });

    it('empties and removes a list', async () => {
        const task = { id: '7', index: LIST, status: 'enqueued' };
        const provider = makeProvider();
        await expect(provider.clearIndex({ index: LIST })).resolves.toEqual(
            task,
        );
        await expect(provider.deleteIndex({ index: LIST })).resolves.toEqual(
            task,
        );
        expect(client.clearObjects).toHaveBeenCalledWith({ indexName: LIST });
        expect(client.deleteIndex).toHaveBeenCalledWith({ indexName: LIST });
    });
});

describe('waiting for a write', () => {
    it('ends only when a slow Algolia has done it', async () => {
        const slow = Promise.withResolvers<{ status: string }>();
        client.waitForTask.mockReturnValue(slow.promise);
        const ended = vi.fn();
        const waiting = makeProvider()
            .waitForTask({ id: '7', index: LIST, status: 'enqueued' })
            .then(ended);
        await vi.waitFor(() =>
            expect(client.waitForTask).toHaveBeenCalledWith({
                indexName: LIST,
                taskID: 7,
            }),
        );
        expect(ended).not.toHaveBeenCalled();
        slow.resolve({ status: 'published' });
        await waiting;
        expect(ended).toHaveBeenCalledWith({
            id: '7',
            index: LIST,
            status: 'succeeded',
        });
    });

    it('passes on that Algolia never finished', async () => {
        client.waitForTask.mockRejectedValue(new Error('Too slow'));
        await expect(
            makeProvider().waitForTask({
                id: '7',
                index: LIST,
                status: 'enqueued',
            }),
        ).rejects.toThrow('Too slow');
    });
});

describe('reading', () => {
    it('names only our own lists', async () => {
        await expect(makeProvider().listIndexes()).resolves.toEqual([
            { name: LIST, provider: 'algolia', document_count: 12 },
        ]);
    });

    it.each([1, 1000])(
        'counts the whole inventory without a search for take %i',
        async (take) => {
            client.browse
                .mockResolvedValueOnce({
                    hits: [{ objectID: 'a', title: 'Pizza', hidden: true }],
                    cursor: 'next',
                })
                .mockResolvedValueOnce({
                    hits: [{ objectID: 'b', title: 'Pasta' }],
                });
            const answer = await makeProvider().search({
                index: makeDefinition(),
                attributes_to_retrieve: ['id', 'title'],
                pagination: { take },
                search_options: {},
            });
            expect(answer.metadata).toEqual({ skip: 0, take, count: 2 });
            expect(answer.hits).toEqual(
                [
                    { id: 'a', document: { id: 'a', title: 'Pizza' } },
                    { id: 'b', document: { id: 'b', title: 'Pasta' } },
                ].slice(0, take),
            );
            expect(client.browse).toHaveBeenNthCalledWith(1, {
                indexName: LIST,
                browseParams: { attributesToRetrieve: ['id', 'title'] },
            });
            expect(client.browse).toHaveBeenNthCalledWith(2, {
                indexName: LIST,
                browseParams: { cursor: 'next' },
            });
            expect(client.searchSingleIndex).not.toHaveBeenCalled();
        },
    );

    it('never compares a partial list or retries it as a search', async () => {
        client.browse
            .mockResolvedValueOnce({ hits: [{ objectID: 'a' }], cursor: 'b' })
            .mockRejectedValueOnce(refusal(403));
        await expect(
            makeProvider().search({ ...makeQuery(), q: '' }),
        ).rejects.toMatchObject({ status: 403 });
        expect(client.searchSingleIndex).not.toHaveBeenCalled();
    });

    it('gives what was found', async () => {
        await expect(makeProvider().search(makeQuery())).resolves.toEqual({
            hits: [
                {
                    id: 'prod_1',
                    document: { id: 'prod_1', title: 'Kipshoarma' },
                },
            ],
            metadata: { skip: 10, take: 5, count: 31 },
        });
        expect(client.searchSingleIndex).toHaveBeenCalledWith({
            indexName: LIST,
            searchParams: expect.objectContaining({
                query: 'kip',
                offset: 10,
                length: 5,
                analytics: false,
                clickAnalytics: false,
            }) as unknown,
        });
    });

    it.each([
        ['filters', { filters: { group: 'pages' } }],
        ['order', { pagination: { order: { title: 'ASC' as const } } }],
        ['facets', { search_options: { facets: ['group'] } }],
    ])('refuses %s instead of leaving them out', async (name, extra) => {
        await expect(
            makeProvider().search({ ...makeQuery(), ...extra }),
        ).rejects.toThrow(name);
        expect(client.searchSingleIndex).not.toHaveBeenCalled();
    });
});

describe('a refusing Algolia', () => {
    it('calls a missing list not found, so Medusa asks again', async () => {
        client.searchSingleIndex.mockRejectedValue(refusal(404));
        await expect(makeProvider().search(makeQuery())).rejects.toMatchObject({
            type: MedusaError.Types.NOT_FOUND,
        });
    });

    it('keeps the number of "too many", so Medusa waits', async () => {
        client.saveObjects.mockRejectedValue(refusal(429));
        await expect(
            makeProvider().upsertDocuments({
                index: LIST,
                definition: makeDefinition(),
                documents: [{ id: 'prod_1' }],
            }),
        ).rejects.toMatchObject({ status: 429 });
    });
});

describe('when nothing may be sent', () => {
    it.each([
        [
            'without a key',
            () => readKey.mockResolvedValue({ ok: false, reason: 'missing' }),
        ],
        [
            'without an application',
            () => readSettings.mockResolvedValue({ enabled: true, appId: '' }),
        ],
        [
            'with search switched off',
            () =>
                readSettings.mockResolvedValue({
                    enabled: false,
                    appId: 'APP',
                }),
        ],
        ['on a computer', () => vi.stubEnv('SHOP_MODE', 'local')],
    ])('answers "succeeded" %s', async (_name, prepare) => {
        prepare();
        const provider = makeProvider();
        const tasks = await Promise.all(callAll(provider));
        expect(tasks.map(({ status }) => status)).toEqual(
            tasks.map(() => 'succeeded'),
        );
        await expect(provider.listIndexes()).resolves.toEqual([]);
        await expect(provider.search(makeQuery())).resolves.toEqual({
            hits: [],
            metadata: { skip: 10, take: 5, count: 0 },
        });
        expect(algoliasearch).not.toHaveBeenCalled();
    });

    it('never reaches a live list from a test system', async () => {
        await Promise.all(callAll(makeProvider('minomarkt_live'), LIVE_LIST));
        expect(algoliasearch).not.toHaveBeenCalled();
    });

    it('reads new settings and keys at each call', async () => {
        const provider = makeProvider();
        await provider.listIndexes();
        readKey.mockResolvedValue({ ok: true, value: 'newer' });
        await provider.listIndexes();
        expect(algoliasearch.mock.calls).toEqual([
            ['APP', 'invented'],
            ['APP', 'newer'],
        ]);
        expect(readSettings).toHaveBeenCalledWith('search', { fresh: true });
    });
});

describe('a list without our name in front', () => {
    it('is never touched', async () => {
        const calls = callAll(makeProvider(), 'old_shop');
        const answers = await Promise.allSettled([
            ...calls,
            makeProvider().search(makeQuery('old_shop')),
        ]);
        expect(answers.map(({ status }) => status)).toEqual(
            answers.map(() => 'rejected'),
        );
        expect(algoliasearch).not.toHaveBeenCalled();
    });

    it('counts as missing, so the list of a new mode fills itself', async () => {
        await expect(
            makeProvider('minomarkt_live').search(makeQuery(LIST)),
        ).rejects.toMatchObject({ type: 'not_found' });
        expect(algoliasearch).not.toHaveBeenCalled();
    });
});
