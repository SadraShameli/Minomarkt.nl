import type { CollectionConfig, Config } from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { search } from '~/content/plugins/search';

vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/content/lists/made-blocks', () => ({ blocks: [] }));

const store = {
    create: vi.fn(),
    delete: vi.fn(),
    find: vi.fn(),
    findByID: vi.fn(),
    logger: { error: vi.fn() },
    update: vi.fn(),
};

const PAGE = {
    _status: 'published',
    address: 'over-ons',
    blocks: [],
    id: 3,
    title: 'Over ons',
    updatedAt: '2027-01-09T12:00:00.000Z',
};

async function collectionsWithSearch(): Promise<CollectionConfig[]> {
    const config = await search({
        collections: [
            { fields: [], slug: 'pages' },
            { fields: [], slug: 'articles' },
            { fields: [], slug: 'topics' },
        ],
    } as unknown as Config);
    return config.collections ?? [];
}

async function save(document: object): Promise<void> {
    const pages = (await collectionsWithSearch()).find(
        ({ slug }) => slug === 'pages',
    );
    const [hook] = pages?.hooks?.afterChange ?? [];
    await hook?.({
        doc: document,
        operation: 'update',
        req: {
            context: {},
            payload: Object.assign(store, { config: {} }),
        },
    } as unknown as Parameters<typeof hook>[0]);
}

beforeEach(() => {
    vi.clearAllMocks();
    store.find.mockResolvedValue({ docs: [] });
    store.findByID.mockResolvedValue(PAGE);
});

describe('the search collection', () => {
    it('follows pages and articles, and is closed for visitors', async () => {
        const collections = await collectionsWithSearch();
        const followed = collections.filter(
            ({ hooks }) => hooks?.afterChange?.length,
        );
        expect(followed.map(({ slug }) => slug)).toEqual(['pages', 'articles']);
        const list = collections.find(({ slug }) => slug === 'search');
        const visitor = { req: { user: null } } as never;
        expect(list?.access?.read?.(visitor)).toBe(false);
        expect(list?.access?.create?.(visitor)).toBe(false);
    });

    it('takes in a published page', async () => {
        await save(PAGE);
        expect(store.create).toHaveBeenCalledWith(
            expect.objectContaining({
                collection: 'search',
                data: expect.objectContaining({
                    address: '/over-ons/',
                    changedAt: PAGE.updatedAt,
                    doc: { relationTo: 'pages', value: 3 },
                    priority: 1,
                    title: 'Over ons',
                }),
            }),
        );
    });

    it('takes in no draft', async () => {
        const draft = { ...PAGE, _status: 'draft' };
        store.findByID.mockResolvedValue(draft);
        await save(draft);
        expect(store.create).not.toHaveBeenCalled();
    });

    it('lets a draft without a title and address be saved', async () => {
        await save({ ...PAGE, _status: 'draft', address: null, title: null });
        expect(store.findByID).not.toHaveBeenCalled();
        expect(store.create).not.toHaveBeenCalled();
    });

    it('takes out a page that is no longer published', async () => {
        const draft = { ...PAGE, _status: 'draft' };
        store.findByID.mockResolvedValue(draft);
        store.find
            .mockResolvedValueOnce({ docs: [{ id: 9 }] })
            .mockResolvedValueOnce({ docs: [] });
        await save(draft);
        expect(store.delete).toHaveBeenCalledWith(
            expect.objectContaining({ collection: 'search', id: 9 }),
        );
    });

    it('takes out a page that got a password', async () => {
        await save({ ...PAGE, password: 'sesam' });
        expect(store.delete).toHaveBeenCalledWith(
            expect.objectContaining({
                collection: 'search',
                where: {
                    'doc.relationTo': { equals: 'pages' },
                    'doc.value': { equals: 3 },
                },
            }),
        );
        expect(store.create).not.toHaveBeenCalled();
    });

    it('stays as it is when only a draft got a password', async () => {
        await save({ ...PAGE, _status: 'draft', password: 'sesam' });
        expect(store.delete).not.toHaveBeenCalled();
    });
});
