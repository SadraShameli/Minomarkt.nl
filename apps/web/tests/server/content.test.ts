import type { Block, Field } from 'payload';
import type * as Payload from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as z from 'zod';

import { readArticle } from '~/server/content/article';
import { readArticles, readTopics } from '~/server/content/articles';
import { readDraft } from '~/server/content/draft';
import { readMenuDesigns } from '~/server/content/menu-designs';
import { readMenus } from '~/server/content/menus';
import { readPageLinks } from '~/server/content/page-links';
import { readPages } from '~/server/content/page-list';
import { readPage, readPageById } from '~/server/content/pages';
import { readQuestions } from '~/server/content/questions';
import { readSearchPages } from '~/server/content/search-pages';
import { readGlobal, readSite } from '~/server/content/site';
import { readFixedTitleLanguages } from '~/server/content/title-languages';

type Row = Readonly<Record<string, unknown>>;

const shownAsDraft = vi.hoisted(() => new Set<string>());

const {
    find,
    findByID,
    findGlobal,
    getPayload,
    isOwner,
    readMenu,
    readSettings,
    tagsOf,
} = vi.hoisted(() => ({
    find: vi.fn(),
    findByID: vi.fn(),
    findGlobal: vi.fn(),
    getPayload: vi.fn(),
    isOwner: vi.fn(),
    readMenu: vi.fn(),
    readSettings: vi.fn(),
    tagsOf: new Map<string, readonly string[]>(),
}));

vi.mock('~/server/incomplete-page', () => ({
    leavePageOutOfMemory: () => Promise.resolve(),
}));
vi.mock('next/cache', () => ({
    unstable_cache: (
        read: () => Promise<unknown>,
        names: string[],
        { tags }: { tags: string[] },
    ) => {
        tagsOf.set(names.join(' '), tags);
        return read;
    },
}));
vi.mock('payload', async (load) => ({
    ...(await load<typeof Payload>()),
    getPayload,
}));
vi.mock('~/server/drafts', () => ({
    openDrafts: isOwner,
    showsDrafts: (collection: string) => shownAsDraft.has(collection),
}));
vi.mock('~/environment', () => ({ environment: {} }));
vi.mock('~/payload.config', () => ({
    default: Promise.resolve({
        globals: [
            {
                flattenedFields: [
                    { name: 'title', type: 'text' },
                    { hidden: true, name: 'secret', type: 'text' },
                ],
                slug: 'footer',
            },
        ],
    }),
}));
vi.mock('~/server/shop', () => ({
    isProblem: (answer: object) => 'code' in answer,
    readMenu,
    readSettings,
}));
vi.mock('~/content/lists/blocks', () => {
    const button: Field = {
        custom: { view: 'link' },
        fields: [],
        name: 'button',
        type: 'group',
    };
    const block: Block = {
        fields: [
            { name: 'title', type: 'text' },
            { hidden: true, name: 'secret', type: 'text' },
            button,
            {
                fields: [{ name: 'word', type: 'text' }],
                name: 'rows',
                type: 'array',
            },
            { name: 'photo', relationTo: 'media', type: 'upload' },
            {
                hasMany: true,
                name: 'questions',
                relationTo: 'questions',
                type: 'relationship',
            },
        ],
        slug: 'opening',
    };
    return { blocks: [block] };
});
vi.mock('~/content/lists/designs', () => ({
    designs: [
        {
            fields: [{ name: 'classic_title', type: 'text' }],
            label: 'Klassiek',
            slug: 'classic',
        },
    ],
}));

const DAY = '2027-01-09T12:00:00.000Z';
const LIVE = { _status: 'published', updatedAt: DAY };
const DRAFT = { _status: 'draft', updatedAt: DAY };

const MADE = '2025-03-08T20:19:43.000Z';
const ABOUT = {
    ...LIVE,
    address: 'over-ons',
    createdAt: MADE,
    id: 1,
    title: 'Over ons',
};
const PLANNED = { ...DRAFT, address: 'gepland', id: 2, title: 'Gepland' };
const CLOSED = {
    ...LIVE,
    address: 'geheim',
    blocks: [{ blockType: 'opening', id: 'a', title: 'Verborgen zin' }],
    id: 3,
    password: 'sesam',
    title: 'Geheim',
};
const PHOTO = {
    alternativeText: 'Pizza',
    height: 800,
    id: 7,
    url: '/api/media/file/pizza.webp',
    width: 1200,
};

function textOf(...children: unknown[]) {
    return { root: { children, type: 'root' } };
}

function words(text: string) {
    return { children: [{ text, type: 'text' }], type: 'paragraph' };
}

let stored: Record<string, readonly Row[]>;
let globals: Record<string, Row>;

function fits(row: Row, where: Row): boolean {
    return Object.entries(where).every(([name, rule]) => {
        if (name === 'and') {
            return (rule as Row[]).every((one) => fits(row, one));
        }
        if (name === 'or') {
            return (rule as Row[]).some((one) => fits(row, one));
        }
        const value: unknown = row[name] ?? null;
        const isThere = value !== null;
        return Object.entries(rule as Row).every(([test, wanted]) =>
            test === 'exists'
                ? isThere === wanted
                : String(value) === String(wanted),
        );
    });
}

function inAllLanguages({
    address,
    id,
    name,
    otherAddresses = {},
    otherNames = {},
    title,
}: Row): Row {
    return {
        address: { nl: address, ...(otherAddresses as Row) },
        id,
        name: { nl: name, ...(otherNames as Row) },
        title: { nl: title, ...(otherNames as Row) },
    };
}

beforeEach(() => {
    findByID.mockReset();
    shownAsDraft.clear();
    tagsOf.clear();
    stored = { pages: [ABOUT, PLANNED, CLOSED] };
    globals = {};
    find.mockImplementation(
        ({
            collection,
            locale,
            where = {},
        }: {
            collection: string;
            locale: string;
            where?: Row;
        }) => {
            const rows = (stored[collection] ?? []).filter((row) =>
                fits(row, where),
            );
            return Promise.resolve({
                docs: locale === 'all' ? rows.map(inAllLanguages) : rows,
            });
        },
    );
    findGlobal.mockImplementation(({ slug }: { slug: string }) =>
        Promise.resolve(globals[slug] ?? {}),
    );
    getPayload.mockResolvedValue({ find, findGlobal });
    readMenu.mockResolvedValue({
        categories: [{ address: 'pizzas', id: 'cat_1' }],
        dishes: [{ address: 'kebab', id: 'prod_1' }],
        packages: [{ address: 'gezin', id: 'pack_1' }],
    });
});

describe('a page', () => {
    it('is found by its address and by its number', async () => {
        const page = await readPage('/over-ons/');
        expect(page).toMatchObject({
            address: '/over-ons/',
            id: '1',
            madeAt: MADE,
            needsPassword: false,
            title: 'Over ons',
        });
        await expect(readPageById('1')).resolves.toEqual(page);
    });

    it.each(['/gepland/', '/weg/', 'over-ons'])(
        'is nothing at %s',
        async (address) => {
            await expect(readPage(address)).resolves.toBeNull();
        },
    );

    it('tells only its name when it has a password', async () => {
        const page = await readPage('/geheim/');
        expect(page).toEqual({
            address: '/geheim/',
            id: '3',
            isOutOfGoogle: false,
            needsPassword: true,
            paths: { nl: '/geheim/' },
            title: 'Geheim',
            titleLanguages: [],
            updatedAt: DAY,
        });
        expect(JSON.stringify(await readPages())).not.toContain('sesam');
    });

    it('knows in which languages it has a title, also the same one', async () => {
        stored.pages = [
            { ...ABOUT, otherNames: { ar: ' ', en: 'Over ons', pl: null } },
        ];
        await expect(readPage('/over-ons/')).resolves.toMatchObject({
            titleLanguages: ['en'],
        });
    });

    it('knows its address in every language', async () => {
        stored.pages = [
            { ...ABOUT, otherAddresses: { en: null, pl: 'o-mino' } },
        ];
        await expect(readPage('/over-ons/')).resolves.toMatchObject({
            paths: { nl: '/over-ons/', pl: '/o-mino/' },
        });
    });

    it.each([
        ['a title of the owner', { en: 'Deals', nl: 'Samen' }, ['en']],
        [
            'the standard title',
            { nl: '' },
            ['en', 'de', 'tr', 'ar', 'fa', 'pl', 'uk'],
        ],
        [
            'nothing saved yet, so Payload gives the standard one',
            'Pakketten',
            ['en', 'de', 'tr', 'ar', 'fa', 'pl', 'uk'],
        ],
    ])(
        'with all packages has its languages with %s',
        async (_name, title, languages) => {
            globals = { 'packages-page': { title } };
            await expect(
                readFixedTitleLanguages('packages-page'),
            ).resolves.toEqual(languages);
        },
    );

    it('stays closed when the password came after the list', async () => {
        find.mockResolvedValueOnce({ docs: [{ ...CLOSED, password: '' }] });
        await expect(readPage('/geheim/')).resolves.toBeNull();
    });

    it('stands at / for the home page', async () => {
        stored.pages = [{ ...ABOUT, address: '/' }];
        await expect(readPage('/')).resolves.toMatchObject({ address: '/' });
    });

    it('starts the clock for planned pages and has its cache names', async () => {
        await readPage('/over-ons/');
        expect(getPayload).toHaveBeenCalledWith(
            expect.objectContaining({ cron: true }),
        );
        expect(tagsOf.get('content nl page 1')).toEqual(['content', 'page:1']);
    });

    it('shows its blocks without hidden fields', async () => {
        const block = {
            blockType: 'opening',
            button: {
                category: 'cat_1',
                kind: 'category',
                look: 'link',
                text: 'Bestel',
            },
            id: 'a',
            photo: PHOTO,
            questions: [
                { ...LIVE, id: 4, question: 'Halal?' },
                { ...DRAFT, id: 5, question: 'Nog niet' },
                6,
            ],
            secret: 'x',
            title: 'Hoi',
        };
        const unknown = { blockType: 'gone', id: 'b' };
        stored.pages = [{ ...ABOUT, blocks: [block, unknown] }];
        const page = await readPage('/over-ons/');
        expect(page).toMatchObject({
            blocks: [
                {
                    blockType: 'opening',
                    button: {
                        address: '/categorie/pizzas/',
                        id: 'cat_1',
                        kind: 'category',
                        look: 'link',
                        newTab: false,
                        text: 'Bestel',
                    },
                    id: 'a',
                    photo: { address: PHOTO.url, id: '7' },
                    questions: [{ address: null, id: '4', name: 'Halal?' }],
                    title: 'Hoi',
                },
            ],
        });
        expect(JSON.stringify(page)).not.toContain('secret');
    });
});

describe('a draft', () => {
    beforeEach(() => {
        isOwner.mockResolvedValue(true);
        findByID.mockResolvedValue({ ...PLANNED, address: null });
        getPayload.mockResolvedValue({ find, findByID, findGlobal });
    });

    it('is for the owner only', async () => {
        await expect(readDraft('pages', '2')).resolves.toMatchObject({
            page: { id: '2', title: 'Gepland' },
        });
        isOwner.mockResolvedValue(false);
        await expect(readDraft('pages', '2')).resolves.toBeNull();
    });

    it('may be an article that is not finished', async () => {
        findByID.mockResolvedValue({ ...DRAFT, date: DAY, id: 3 });
        await expect(readDraft('articles', '3')).resolves.toMatchObject({
            article: { address: '', id: '3', summary: '', text: null },
        });
    });

    it('of a question shows it in a page of its own', async () => {
        const question = {
            ...DRAFT,
            answer: textOf(words('Ja.')),
            id: 5,
            question: 'Nog niet?',
        };
        stored.questions = [question];
        findByID.mockResolvedValue(question);
        shownAsDraft.add('questions');
        await expect(readDraft('questions', '5')).resolves.toMatchObject({
            page: {
                blocks: [{ questions: [{ id: '5', name: 'Nog niet?' }] }],
            },
        });
        await expect(readQuestions()).resolves.toMatchObject([
            { question: 'Nog niet?' },
        ]);
        expect(tagsOf.has('all questions')).toBe(false);
    });

    it('of a menu shows the home page around it', async () => {
        stored.pages = [{ ...ABOUT, address: '/' }];
        stored.menus = [
            {
                ...DRAFT,
                id: 1,
                items: [{ kind: 'own_address', text: 'Nieuw', url: '/x/' }],
                place: 'footer',
            },
        ];
        findByID.mockResolvedValue({ id: 1 });
        await expect(readMenus()).resolves.toMatchObject({ footer: [] });
        shownAsDraft.add('menus');
        await expect(readDraft('menus', '1')).resolves.toMatchObject({
            page: { address: '/' },
        });
        await expect(readMenus()).resolves.toMatchObject({
            footer: [{ link: { text: 'Nieuw' } }],
        });
    });

    it.each([
        ['users', '1'],
        ['media', '1'],
        ['pages', 'x'],
    ])('is never asked of %s %s', async (collection, id) => {
        await expect(readDraft(collection, id)).resolves.toBeNull();
        expect(findByID).not.toHaveBeenCalled();
    });
});

describe('a text', () => {
    function textLink(value: unknown) {
        return {
            children: [{ text: 'hier', type: 'text' }],
            fields: {
                doc: { relationTo: 'pages', value },
                linkType: 'internal',
            },
            type: 'link',
        };
    }

    async function answerWith(...nodes: unknown[]) {
        stored.questions = [
            { ...LIVE, answer: textOf(...nodes), id: 1, question: 'Waar?' },
        ];
        const [question] = await readQuestions();
        return question?.answer?.root.children;
    }

    it('links to the address of a page that is live', async () => {
        await expect(answerWith(textLink(ABOUT))).resolves.toEqual([
            {
                children: [{ text: 'hier', type: 'text' }],
                fields: {
                    linkType: 'custom',
                    newTab: false,
                    url: '/over-ons/',
                },
                type: 'link',
            },
        ]);
    });

    it.each([
        ['a draft', PLANNED],
        ['a page that is gone', 9],
    ])('keeps only the words of a link to %s', async (_, value) => {
        await expect(answerWith(textLink(value))).resolves.toEqual([
            { text: 'hier', type: 'text' },
        ]);
    });

    it('shows a list in a block whose rows have no number', async () => {
        const fields = {
            blockType: 'opening',
            id: 'a',
            rows: [{ word: 'Vers' }],
        };
        await expect(
            answerWith({ fields, type: 'block' }),
        ).resolves.toMatchObject([{ fields: { rows: [{ word: 'Vers' }] } }]);
    });

    it('writes the days of the cart as the settings say', async () => {
        readSettings.mockResolvedValue({
            ordering: { cartDays: 3, cartDaysAccount: 10 },
        });
        const words = (blockType: string) => ({
            fields: { blockType, id: 'a' },
            type: 'inlineBlock',
        });
        await expect(
            answerWith(words('cart-period'), words('unknown')),
        ).resolves.toMatchObject([
            { text: '3 dagen, met een account 10 dagen', type: 'text' },
        ]);
    });

    it.each([
        ['only-with-sms', { addressSearch: true, sms: false }],
        ['only-with-address-search', { addressSearch: false, sms: true }],
    ])('names a service only while it is on: %s', async (mark, services) => {
        const line = (blockType: string, text: string) => ({
            children: [
                { fields: { blockType, id: 'a' }, type: 'inlineBlock' },
                { text, type: 'text' },
            ],
            type: 'listitem',
        });
        const list = {
            children: [
                {
                    children: [{ text: 'Altijd', type: 'text' }],
                    type: 'listitem',
                },
                line(mark, 'Soms'),
            ],
            type: 'list',
        };
        const always = {
            children: [{ text: 'Altijd', type: 'text' }],
            type: 'listitem',
        };
        readSettings.mockResolvedValue({ services });
        await expect(answerWith(list)).resolves.toEqual([
            { children: [always], type: 'list' },
        ]);
        readSettings.mockResolvedValue({
            services: { addressSearch: true, sms: true },
        });
        await expect(answerWith(list)).resolves.toEqual([
            {
                children: [
                    always,
                    {
                        children: [{ text: 'Soms', type: 'text' }],
                        type: 'listitem',
                    },
                ],
                type: 'list',
            },
        ]);
    });

    it('leaves out a photo that is gone', async () => {
        await expect(
            answerWith(
                { type: 'upload', value: 7 },
                { type: 'upload', value: PHOTO },
            ),
        ).resolves.toMatchObject([{ value: { address: PHOTO.url } }]);
    });
});

describe('articles', () => {
    const ARTICLE = {
        ...LIVE,
        address: 'kebab',
        date: DAY,
        id: 1,
        text: textOf(words('Eerste zin.'), words('Tweede zin.')),
        title: 'Kebab',
        topic: { address: 'eten', id: 2, name: 'Eten' },
    };

    it('have the start of the text when there is no summary', async () => {
        stored.articles = [ARTICLE, { ...ARTICLE, ...DRAFT, id: 2 }];
        await expect(readArticles()).resolves.toEqual([
            {
                address: '/kennisbank/kebab/',
                date: DAY,
                id: '1',
                isOutOfGoogle: false,
                paths: { nl: '/kennisbank/kebab/' },
                photo: null,
                summary: 'Eerste zin. Tweede zin.',
                title: 'Kebab',
                titleLanguages: [],
                topic: { address: 'eten', id: '2', name: 'Eten' },
                updatedAt: DAY,
                wordCount: 4,
            },
        ]);
    });

    it('cut a long text after 30 words', async () => {
        const text = textOf(words('woord '.repeat(31)));
        stored.articles = [{ ...ARTICLE, text }];
        const [article] = await readArticles();
        expect(article?.summary).toBe(`${'woord '.repeat(30).trim()}…`);
    });

    it('give text and search texts one by one', async () => {
        const meta = {
            description: null,
            outOfGoogle: true,
            title: 'Zoektitel',
        };
        stored.articles = [{ ...ARTICLE, meta, summary: 'Kort' }];
        await expect(readArticle('/kennisbank/kebab/')).resolves.toMatchObject({
            isOutOfGoogle: true,
            searchDescription: '',
            searchTitle: 'Zoektitel',
            summary: 'Kort',
            text: { root: { type: 'root' } },
        });
    });
});

describe('menus', () => {
    it('leave out what leads nowhere', async () => {
        stored.menus = [
            {
                ...LIVE,
                id: 1,
                items: [
                    {
                        children: [
                            { dish: 'prod_1', kind: 'dish', text: 'Kebab' },
                            { dish: 'gone', kind: 'dish', text: 'Weg' },
                        ],
                        kind: 'page',
                        page: ABOUT,
                        showPackages: true,
                        text: 'Over ons',
                    },
                    { kind: 'page', page: PLANNED, text: 'Gepland' },
                ],
                place: 'main',
            },
        ];
        const menus = await readMenus();
        expect(menus).toMatchObject({
            footer: [],
            legal: [],
            main: [
                {
                    children: [{ link: { address: '/gerecht/kebab/' } }],
                    link: { address: '/over-ons/', text: 'Over ons' },
                    showMenuSections: false,
                    showPackages: true,
                },
            ],
        });
        expect(menus.main).toHaveLength(1);
        expect(menus.main[0]?.children).toHaveLength(1);
        expect(tagsOf.get('content nl all menus')).toEqual([
            'content',
            'menus',
        ]);
    });

    it('keep their other links when Medusa is silent', async () => {
        readMenu.mockResolvedValue({ code: 'busy', values: {} });
        const items = [
            { dish: 'prod_1', kind: 'dish', text: 'Kebab' },
            { kind: 'own_address', text: 'Bel', url: 'tel:+31600000000' },
            {
                file: { filename: 'catering 2027.pdf', id: 4 },
                kind: 'file',
                text: 'Folder',
            },
        ];
        stored.menus = [{ ...LIVE, id: 1, items, place: 'footer' }];
        const { footer } = await readMenus();
        expect(footer.map(({ link }) => link.address)).toEqual([
            'tel:+31600000000',
            '/api/media/file/catering%202027.pdf',
        ]);
    });
});

describe('page links', () => {
    it('use the chosen page', async () => {
        stored.pages = [ABOUT, { ...ABOUT, address: 'wij', id: 8 }];
        globals['page-links'] = { about: { ...ABOUT, address: 'wij', id: 8 } };
        const { about } = await readPageLinks();
        expect(about).toMatchObject({ address: '/wij/', id: '8' });
    });

    it.each([
        ['nothing', null],
        ['a draft', PLANNED],
        ['a page that is gone', 9],
    ])('use the usual address for %s', async (_, about) => {
        globals['page-links'] = { about };
        const links = await readPageLinks();
        expect(links.about).toMatchObject({ address: '/over-ons/', id: '1' });
        expect(links.contact).toBeNull();
    });
});

describe('the other doors', () => {
    it('give the icon and the picture of the site', async () => {
        globals.site = { icon: PHOTO, socialPhoto: null };
        await expect(readSite()).resolves.toMatchObject({
            icon: { id: '7' },
            socialPhoto: null,
        });
        expect(tagsOf.get('content nl global site')).toEqual([
            'content',
            'site',
        ]);
    });

    it('give a global of another part without its hidden fields', async () => {
        globals.footer = { secret: 'x', title: 'Volg ons' };
        await expect(
            readGlobal('footer', z.looseObject({ title: z.string() })),
        ).resolves.toEqual({ title: 'Volg ons' });
        await expect(readGlobal('error-pages', z.unknown())).rejects.toThrow(
            'error-pages',
        );
    });

    it('give designs that are on, with their own settings', async () => {
        const design = {
            ...LIVE,
            classic: { classic_title: 'Menu' },
            creme: { creme_title: 'Oud' },
            design: 'classic',
            id: 1,
            name: 'Bord',
            on: true,
        };
        stored['menu-designs'] = [design, { ...design, id: 2, on: false }];
        await expect(readMenuDesigns()).resolves.toEqual([
            {
                design: 'classic',
                dutchName: 'Bord',
                id: '1',
                name: 'Bord',
                settings: { classic_title: 'Menu' },
            },
        ]);
        expect(find).toHaveBeenLastCalledWith(
            expect.objectContaining({
                collection: 'menu-designs',
                fallbackLocale: false,
            }),
        );
    });

    it('give the topics with their own search texts', async () => {
        stored.topics = [
            {
                address: 'halal',
                id: 1,
                meta: {
                    description: 'Alles over halal',
                    outOfGoogle: false,
                    title: 'Halal eten',
                },
                name: 'Halal',
                otherNames: { en: 'Halal' },
            },
            { address: 'deeg', id: 2, name: 'Deeg' },
        ];
        await expect(readTopics()).resolves.toEqual([
            {
                address: 'halal',
                id: '1',
                isOutOfGoogle: false,
                name: 'Halal',
                searchDescription: 'Alles over halal',
                searchTitle: 'Halal eten',
                titleLanguages: ['en'],
            },
            {
                address: 'deeg',
                id: '2',
                isOutOfGoogle: false,
                name: 'Deeg',
                searchDescription: '',
                searchTitle: '',
                titleLanguages: [],
            },
        ]);
    });
});

describe('the search', () => {
    it('gets every open page and article, and no others', async () => {
        stored.articles = [
            {
                ...LIVE,
                address: 'kebab',
                id: 1,
                text: textOf(words('Eerste zin.')),
                title: 'Kebab',
            },
        ];
        const pages = await readSearchPages();
        expect(pages.map(({ address, id }) => [id, address])).toEqual([
            ['pages-1', '/over-ons/'],
            ['articles-1', '/kennisbank/kebab/'],
        ]);
    });
});
