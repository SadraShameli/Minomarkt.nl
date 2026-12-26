import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    ContentPage,
    describeContentPage,
    OpenPageView,
} from '~/views/content-page';

import { blockOf, NO_SEARCH, openPage, textOf } from './page';

const { door, notFound, readOpenedPage, readSettings } = vi.hoisted(() => ({
    door: { readPage: vi.fn(), readPageLinks: vi.fn(), readSite: vi.fn() },
    notFound: vi.fn(),
    readOpenedPage: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('next/navigation', () => ({ notFound }));
vi.mock('react', async (load) => ({
    ...(await load<typeof import('react')>()),
    cache: <Work,>(work: Work) => work,
}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/server/content', () => door);
vi.mock('~/server/page-password', () => ({ readOpenedPage }));
vi.mock('~/server/shop', () => ({ readSettings }));
vi.mock('~/views/block-boundary', () => ({ BlockBoundary: 'boundary' }));
vi.mock('~/views/page-records', () => ({ PageRecords: 'page-records' }));
vi.mock('~/views/password/password-view', () => ({
    PasswordView: 'password-view',
}));
vi.mock('~/views/index', () => ({
    pickView: () => 'plain',
    VIEWS: { plain: 'plain-view' },
}));
vi.mock('~/views/password/password-view', () => ({
    PasswordView: 'password-view',
}));

const CLOSED = { ...openPage({ title: 'Besloten' }), needsPassword: true };

function shownIn(element: Awaited<ReturnType<typeof ContentPage>>): unknown {
    return element.props.children[0].type;
}

beforeEach(() => {
    vi.resetAllMocks();
    notFound.mockImplementation(() => {
        throw new Error('NOT_FOUND');
    });
    door.readPageLinks.mockResolvedValue({});
    door.readSite.mockResolvedValue({ icon: null, socialPhoto: null });
    readSettings.mockResolvedValue({ code: 'busy', values: {} });
});

describe('a page of Payload', () => {
    const show = () =>
        ContentPage({ address: '/x/', searchParams: NO_SEARCH });

    it('shows the missing page at the address of the proxy', async () => {
        await ContentPage({ address: '/~/', searchParams: NO_SEARCH });
        expect(door.readPage).not.toHaveBeenCalled();
        expect(notFound).not.toHaveBeenCalled();
    });

    it('is not found before anything is shown', async () => {
        door.readPage.mockResolvedValue(null);
        await expect(show()).rejects.toThrow('NOT_FOUND');
    });

    it('asks the password, and opens for who gave it', async () => {
        door.readPage.mockResolvedValue(CLOSED);
        readOpenedPage.mockResolvedValue(null);
        expect(shownIn(await show())).toBe('password-view');
        readOpenedPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe(OpenPageView);
    });

    it('asks no cookie for an ordinary page', async () => {
        door.readPage.mockResolvedValue(openPage());
        expect(shownIn(await show())).toBe(OpenPageView);
        expect(readOpenedPage).not.toHaveBeenCalled();
    });
});

describe('what Google reads', () => {
    it('is the text of the page and its blocks', async () => {
        door.readPage.mockResolvedValue(
            openPage({
                blocks: [
                    blockOf('counter', { text: 'en een blok' }),
                    blockOf('split-content', { text: textOf('en nog een') }),
                ],
                text: textOf('Een tekst'),
            }),
        );
        const { description } = await describeContentPage(
            '/voorbeeld/',
            NO_SEARCH,
        );
        expect(description).toBe('Een tekst en een blok en nog een');
    });

    it('is only the name of a closed page', async () => {
        door.readPage.mockResolvedValue(CLOSED);
        readOpenedPage.mockResolvedValue(openPage());
        const metadata = await describeContentPage('/x/', NO_SEARCH);
        expect(metadata.robots).toEqual({ follow: false, index: false });
        expect(metadata.description).toBeUndefined();
    });

    it('leaves the menu board out of the search results', async () => {
        door.readPage.mockResolvedValue(
            openPage({ blocks: [blockOf('menu-board')] }),
        );
        const { robots } = await describeContentPage(
            '/menu-tv/',
            NO_SEARCH,
        );
        expect(robots).toMatchObject({ index: false });
    });

    it.each([
        ['knowledge-base', 'https://shop.example.test/voorbeeld/?_paged=2'],
        ['counter', 'https://shop.example.test/voorbeeld/'],
    ])('names the second page only of a list: %s', async (slug, canonical) => {
        door.readPage.mockResolvedValue(openPage({ blocks: [blockOf(slug)] }));
        const { alternates } = await describeContentPage(
            '/voorbeeld/',
            Promise.resolve({ _paged: '2' }),
        );
        expect(alternates?.canonical).toBe(canonical);
    });
});
