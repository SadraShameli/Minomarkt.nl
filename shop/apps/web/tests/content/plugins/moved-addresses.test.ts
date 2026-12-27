import type { CollectionConfig, Config, PayloadRequest } from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { movedAddresses } from '~/content/plugins/moved-addresses';

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));

type Row = Record<string, unknown> & { id: number };
type Data = Record<string, unknown>;
type Hook = (args: object) => Promise<unknown>;

const PAGE = 1;

let live: Record<string, Row[]>;
let versions: Row[];
let config: Config;

function rows(collection: string): Row[] {
    return (live[collection] ??= []);
}

function hooksOf(slug: string, kind: string): Hook[] {
    const found = config.collections?.find(
        (collection) => collection.slug === slug,
    );
    const hooks = found?.hooks as Record<string, Hook[]> | undefined;
    return hooks?.[kind] ?? [];
}

const payload = {
    count: async ({
        collection,
        where,
    }: {
        collection: string;
        where: Data;
    }) => ({
        totalDocs: rows(collection).filter((row) =>
            Object.entries(where).every(
                ([name, rule]) => row[name] === (rule as Data).equals,
            ),
        ).length,
    }),
    create: async ({
        collection,
        data,
    }: {
        collection: string;
        data: Data;
    }) => {
        await saveRedirect(data);
        rows(collection).push({ ...data, id: rows(collection).length + 1 });
    },
    find: async ({
        collection,
        where,
    }: {
        collection: string;
        where: Data;
    }) => ({
        docs: rows(collection).filter(
            ({ from }) => from === (where.from as Data).equals,
        ),
    }),
    findByID: async ({ collection, id }: { collection: string; id: number }) =>
        rows(collection).find((row) => row.id === id) ?? null,
    findVersions: async () => ({ docs: versions }),
    update: async ({
        collection,
        data,
        id,
    }: {
        collection: string;
        data: Data;
        id: number;
    }) => {
        const row = rows(collection).find((candidate) => candidate.id === id);
        await saveRedirect(data, row);
        Object.assign(row ?? {}, data);
    },
};

function makeRequest(): PayloadRequest {
    return {
        context: {},
        payload,
        t: (text: string) => text,
    } as unknown as PayloadRequest;
}

async function saveRedirect(data: Data, originalDoc?: Row): Promise<void> {
    for (const hook of hooksOf('redirects', 'beforeValidate')) {
        await hook({ data, originalDoc, req: makeRequest() });
    }
}

async function save(
    collection: string,
    id: number,
    data: Data,
    latest: Data = {},
): Promise<void> {
    const req = makeRequest();
    const row = rows(collection).find((candidate) => candidate.id === id);
    const operation = row ? 'update' : 'create';
    const originalDoc = row && { ...row, ...latest };
    for (const hook of hooksOf(collection, 'beforeChange')) {
        await hook({ data, operation, originalDoc, req });
    }
    const doc: Row = { ...originalDoc, ...data, id };
    if (doc._status !== 'draft') {
        live[collection] = [
            ...rows(collection).filter((candidate) => candidate.id !== id),
            doc,
        ];
    }
    for (const hook of hooksOf(collection, 'afterChange')) {
        await hook({ doc, operation, req });
    }
}

function publish(address: string, id = PAGE): Promise<void> {
    return save('pages', id, { _status: 'published', address });
}

function redirects(): Data[] {
    return rows('redirects').map(({ from, on, to }) => ({
        from,
        on,
        to: (to as { reference?: Data }).reference?.value,
    }));
}

function byOwner(from: string, url: string, on = true): Data {
    return { from, madeBy: 'owner', on, to: { type: 'custom', url } };
}

beforeEach(async () => {
    live = {};
    versions = [];
    const names = ['pages', 'articles', 'topics', 'menus', 'redirects'];
    config = await movedAddresses({
        collections: names.map((slug): CollectionConfig => ({
            fields: [],
            slug,
        })),
    } as unknown as Config);
});

describe('the plugin', () => {
    it('runs after the one that makes the redirects', () => {
        expect(movedAddresses.order).toBeGreaterThan(0);
        expect(hooksOf('redirects', 'beforeValidate')).toHaveLength(1);
        expect(hooksOf('menus', 'afterChange')).toHaveLength(0);
    });
});

describe('a page that gets another address', () => {
    it('is found at every address it had, without doubles', async () => {
        await publish('een');
        await publish('twee');
        await publish('drie');
        await publish('drie');
        expect(redirects()).toEqual([
            { from: '/een/', on: true, to: PAGE },
            { from: '/twee/', on: true, to: PAGE },
        ]);
    });

    it('switches a redirect off when it comes back', async () => {
        await publish('een');
        await publish('twee');
        await publish('een');
        expect(redirects()).toEqual([
            { from: '/een/', on: false, to: PAGE },
            { from: '/twee/', on: true, to: PAGE },
        ]);
    });

    it('waits until the draft goes live, also when that was planned', async () => {
        await publish('een');
        await save('pages', PAGE, { _status: 'draft', address: 'twee' });
        expect(redirects()).toEqual([]);
        await save(
            'pages',
            PAGE,
            { _status: 'published' },
            { _status: 'draft', address: 'twee' },
        );
        expect(redirects()).toEqual([{ from: '/een/', on: true, to: PAGE }]);
    });

    it('remembers the address from before it was taken offline', async () => {
        live.pages = [{ _status: 'draft', address: 'een', id: PAGE }];
        versions = [
            { id: 9, version: { _status: 'published', address: 'een' } },
        ];
        await publish('twee');
        expect(redirects()).toEqual([{ from: '/een/', on: true, to: PAGE }]);
    });

    it('makes none for a page that was never live', async () => {
        live.pages = [{ _status: 'draft', address: 'een', id: PAGE }];
        await publish('twee');
        expect(redirects()).toEqual([]);
    });

    it('makes none for the homepage', async () => {
        await publish('/');
        await publish('thuis');
        expect(redirects()).toEqual([]);
    });
});

describe('articles and topics', () => {
    it('use their own folder', async () => {
        const live = { _status: 'published' };
        await save('articles', 5, { ...live, address: 'deeg' });
        await save('articles', 5, { ...live, address: 'pizzadeeg' });
        await save('topics', 6, { address: 'tips' });
        await save('topics', 6, { address: 'raad' });
        expect(redirects()).toEqual([
            { from: '/kennisbank/deeg/', on: true, to: 5 },
            { from: '/kennisbank-onderwerp/tips/', on: true, to: 6 },
        ]);
    });
});

describe('something new on an old address', () => {
    it('is shown, and the redirect is kept but off', async () => {
        live.redirects = [{ ...byOwner('/actie/', '/menu/'), id: 1 }];
        await publish('actie', 2);
        expect(rows('redirects')).toMatchObject([
            { from: '/actie/', madeBy: 'owner', on: false },
        ]);
    });
});

describe('a redirect of the owner', () => {
    it.each([
        ['to itself', byOwner('/a/', '/a/')],
        ['to itself, written differently', byOwner('A', '/a?x=1')],
        [
            'to itself with the whole address',
            byOwner('/a/', 'https://shop.example.test/a/'),
        ],
        ['back through another one', byOwner('/a/', '/b/')],
    ])('is refused %s', async (_, data) => {
        live.redirects = [{ ...byOwner('/b/', '/a/'), id: 1 }];
        await expect(saveRedirect(data)).rejects.toThrow();
    });

    it.each([
        ['to another site', byOwner('/a/', 'https://other.example.test/a/')],
        ['past one that is off', byOwner('/a/', '/c/')],
        ['that is off', byOwner('/a/', '/a/', false)],
    ])('is taken %s', async (_, data) => {
        live.redirects = [{ ...byOwner('/c/', '/a/', false), id: 1 }];
        await expect(saveRedirect(data)).resolves.toBeUndefined();
    });

    it('is refused from a page that is live, or to that same page', async () => {
        await publish('een');
        await expect(
            saveRedirect(byOwner('/een/', '/menu/')),
        ).rejects.toThrow();
        const toPage = { relationTo: 'pages', value: PAGE };
        await expect(
            saveRedirect({
                from: '/een/',
                on: true,
                to: { reference: toPage, type: 'reference' },
            }),
        ).rejects.toThrow();
    });

    it('may say that an address is gone, but not that of a live page', async () => {
        await publish('een');
        const gone = (from: string) =>
            saveRedirect({ from, on: true, to: { type: 'gone' } });
        await expect(gone('/weg/')).resolves.toBeUndefined();
        await expect(gone('/een/')).rejects.toThrow();
    });

    it('is refused past too many others', async () => {
        live.redirects = [1, 2, 3, 4, 5, 6].map((step) => ({
            ...byOwner(`/${step}/`, `/${step + 1}/`),
            id: step,
        }));
        await expect(saveRedirect(byOwner('/a/', '/1/'))).rejects.toThrow();
    });
});
