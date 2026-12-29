import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/feed/route';

const { readArticles, readSite, SITE } = vi.hoisted(() => ({
    readArticles: vi.fn(),
    readSite: vi.fn(),
    SITE: 'https://shop.example.test',
}));

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));
vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/server/content/articles', () => ({ readArticles }));
vi.mock('~/server/content/site', () => ({ readSite }));

function article(changes: object = {}) {
    return {
        address: '/kennisbank/deeg/',
        date: '2027-01-05T09:00:00.000Z',
        id: 1,
        photo: null,
        summary: 'Zo maken wij deeg.',
        title: 'Deeg',
        topic: null,
        updatedAt: '2027-01-06T09:00:00.000Z',
        ...changes,
    };
}

const CDATA = /<!\[CDATA\[([\s\S]*?)\]\]>/g;

function withoutCdata(xml: string): string {
    return xml.replace(CDATA, (_, text: string) =>
        text
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;'),
    );
}

async function readFeed(): Promise<Document> {
    const text = await (await GET()).text();
    return new DOMParser().parseFromString(withoutCdata(text), 'text/xml');
}

function texts(feed: Document, name: string): (string | null)[] {
    return [...feed.querySelectorAll(`item > ${name}`)].map(
        (element) => element.textContent,
    );
}

beforeEach(() => {
    readArticles.mockResolvedValue([article()]);
    readSite.mockResolvedValue({ icon: null });
});

describe('the news feed', () => {
    it('says what it is and where it stands', async () => {
        const response = await GET();
        expect(response.headers.get('content-type')).toContain(
            'application/rss+xml',
        );
        const text = await response.text();
        expect(text).toContain('<rss version="2.0"');
        expect(text).toContain(`href="${SITE}/feed/"`);
        expect(text).toContain('Wed, 06 Jan 2027 09:00:00 GMT');
    });

    it('has title, address, date, summary, author and photo', async () => {
        readArticles.mockResolvedValue([
            article({
                photo: {
                    address: '/api/media/file/deeg.jpg',
                    alternativeText: 'Deeg',
                    id: '3',
                },
            }),
        ]);
        const text = await (await GET()).text();
        expect(text).toContain('<![CDATA[Deeg]]>');
        expect(text).toContain(`${SITE}/kennisbank/deeg/`);
        expect(text).toContain('Tue, 05 Jan 2027 09:00:00 GMT');
        expect(text).toContain('<![CDATA[Zo maken wij deeg.]]>');
        expect(text).toContain('<author>Mino Grill &amp; Pizza</author>');
        expect(text).toContain(`url="${SITE}/api/media/file/deeg.jpg"`);
        expect(text).toContain('type="image/jpeg"');
    });

    it('leaves the photo out of an article without one', async () => {
        expect(await (await GET()).text()).not.toContain('<enclosure');
    });

    it('stays readable with signs that XML does not allow', async () => {
        readArticles.mockResolvedValue([
            article({
                summary: 'Een ]]> en ]]> en een \0 en \uD800 en 😀',
                title: 'Kaas & <vlees>\v',
            }),
        ]);
        const text = await (await GET()).text();
        expect(text).not.toContain('\0');
        expect(text).not.toContain('\v');
        expect(text).not.toMatch(/\uD800(?![\uDC00-\uDFFF])/);
        const feed = await readFeed();
        expect(feed.querySelector('parsererror')).toBeNull();
        expect(texts(feed, 'title')).toEqual(['Kaas & <vlees>']);
        expect(texts(feed, 'description')).toEqual([
            'Een ]] > en ]] > en een  en  en 😀',
        ]);
    });

    it('works without articles', async () => {
        readArticles.mockResolvedValue([]);
        const response = await GET();
        expect(response.status).toBe(200);
        expect(await response.text()).not.toContain('<item>');
    });

    it('holds the newest 50, in their order, and nothing private', async () => {
        readArticles.mockResolvedValue([
            article({ address: '/kennisbank/x/?key=invented' }),
            ...Array.from({ length: 60 }, (_, index) =>
                article({ title: `Artikel ${index}` }),
            ),
        ]);
        const text = await (await GET()).text();
        const titles = [...text.matchAll(/CDATA\[Artikel (\d+)\]/g)].map(
            ([, place]) => Number(place),
        );
        expect(titles).toEqual(Array.from({ length: 50 }, (_, place) => place));
        expect(text).not.toContain('invented');
    });
});
