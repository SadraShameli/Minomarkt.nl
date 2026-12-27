import type { PayloadRequest } from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    followMove,
    MovedCollection,
    refuseCircle,
    rememberLastAddress,
} from '~/content/hooks/moved-addresses';

vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));

type Row = Record<string, unknown> & { id: number };
type Data = Record<string, unknown>;
type Hook = (args: object) => Promise<unknown>;

const PAGE = 1;

let live: Record<string, Row[]>;
let versions: Row[];

function rows(collection: string): Row[] {
    return (live[collection] ??= []);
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
            Object.entries(where).every(([name, rule]) =>
                name === 'or'
                    ? (rule as Record<string, Data>[]).some(
                          (one) => one['address.nl']?.equals === row.address,
                      )
                    : row[name] === (rule as Data).equals,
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

function makeRequest(locale = 'nl'): PayloadRequest {
    return {
        context: {},
        locale,
        payload,
        t: (text: string) => text,
    } as unknown as PayloadRequest;
}

async function saveRedirect(data: Data, originalDoc?: Row): Promise<void> {
    await (refuseCircle as Hook)({ data, originalDoc, req: makeRequest() });
}

async function save(
    collection: MovedCollection,
    id: number,
    data: Data,
    latest: Data = {},
    locale = 'nl',
): Promise<void> {
    const req = makeRequest(locale);
    const row = rows(collection).find((candidate) => candidate.id === id);
    const operation = row ? 'update' : 'create';
    const originalDoc = row && { ...row, ...latest };
    const remember = rememberLastAddress(collection) as Hook;
    await remember({ data, operation, originalDoc, req });
    const doc: Row = { ...originalDoc, ...data, id };
    if (doc._status !== 'draft') {
        live[collection] = [
            ...rows(collection).filter((candidate) => candidate.id !== id),
            doc,
        ];
    }
    await (followMove(collection) as Hook)({ doc, operation, req });
}

function publish(address: string, id = PAGE): Promise<void> {
    return save(MovedCollection.Pages, id, { _status: 'published', address });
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

beforeEach(() => {
    live = {};
    versions = [];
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
        await save(MovedCollection.Pages, PAGE, {
            _status: 'draft',
            address: 'twee',
        });
        expect(redirects()).toEqual([]);
        await save(
            MovedCollection.Pages,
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

    it('also keeps a word of another language that is changed', async () => {
        const inPolish = (address: string | null) =>
            save(
                MovedCollection.Pages,
                PAGE,
                { _status: 'published', address },
                {},
                'pl',
            );
        await inPolish('stara');
        await inPolish('nowa');
        await inPolish(null);
        expect(redirects()).toEqual([
            { from: '/stara/', on: true, to: PAGE },
            { from: '/nowa/', on: true, to: PAGE },
        ]);
    });

    it('makes none for the homepage', async () => {
        await publish('/');
        await publish('thuis');
        expect(redirects()).toEqual([]);
    });
});

describe('articles', () => {
    it('use their own folder', async () => {
        const live = { _status: 'published' };
        await save(MovedCollection.Articles, 5, { ...live, address: 'deeg' });
        await save(MovedCollection.Articles, 5, {
            ...live,
            address: 'pizzadeeg',
        });
        expect(redirects()).toEqual([
            { from: '/kennisbank/deeg/', on: true, to: 5 },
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
    it('is left alone while it is on, and taken over when it is off', async () => {
        await publish('een');
        live.redirects = [{ ...byOwner('/een/', '/menu/'), id: 1 }];
        await publish('twee');
        expect(rows('redirects')).toMatchObject([
            { from: '/een/', madeBy: 'owner', on: true },
        ]);
        live.pages = [{ _status: 'published', address: 'een', id: PAGE }];
        live.redirects = [{ ...byOwner('/een/', '/menu/', false), id: 1 }];
        await publish('twee');
        expect(rows('redirects')).toMatchObject([
            { from: '/een/', madeBy: 'itself', on: true },
        ]);
    });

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
