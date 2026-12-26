import { describe, expect, it } from 'vitest';

import addresses from './addresses.json' with { type: 'json' };
import {
    Answer,
    describeAnswer,
    GoneBecause,
    joinSources,
    locationsIn,
    publicAddress,
    redirectsIn,
    requireSameRedirects,
    Source,
} from './join-addresses.ts';

const PLAN = `### The 22 redirects of today

| Old address | Goes to |
| --- | --- |
| \`/oud/\` | \`/nieuw/\` |
| \`/eerder/\` | \`/nu/\` |

### Something else

| \`/niet-dit/\` | \`/of-dat/\` |
`;

describe('an address for the list', () => {
    it('keeps the path and the words of a campaign, and nothing else', () => {
        expect(
            [
                'https://shop.example.test/menu/',
                '/menu/?utm_source=qr&utm_medium=tas',
                '/producten/?_product_search&_paged=2',
            ].map(publicAddress),
        ).toEqual(['/menu/', '/menu/?utm_source=qr&utm_medium=tas', '/producten/']);
    });

    it('is no photo', () => {
        expect(publicAddress('/wp-content/uploads/2025/03/foto.jpg')).toBeNull();
    });

    it.each([
        '/menu/?key=geheim',
        '/menu/?mino_token=geheim',
        '/menu/?mail=iemand@example.test',
        '/menu/?mail=iemand%40example.test',
        '/afrekenen/order-received/12/',
        '/account/',
        '/pagina/12345/',
    ])('stops at %s, without naming a key', (address) => {
        expect(() => publicAddress(address)).toThrow();
        try {
            publicAddress(address);
        } catch (error) {
            expect(String(error)).not.toContain('geheim');
        }
    });
});

describe('the sources', () => {
    it('are the redirects of the plan and no other table', () => {
        expect([...redirectsIn(PLAN)]).toEqual([
            ['/oud/', '/nieuw/'],
            ['/eerder/', '/nu/'],
        ]);
    });

    it('are the pages of the sitemap', () => {
        expect(
            locationsIn('<url><loc>/a/</loc></url><url><loc>/b/</loc></url>'),
        ).toEqual(['/a/', '/b/']);
    });

    it('give each address once, with every source', () => {
        expect([
            ...joinSources({
                [Source.Links]: ['/menu/'],
                [Source.Redirects]: ['/oud/'],
                [Source.SearchConsole]: [
                    'https://shop.example.test/menu/',
                    '/menu/?_paged=2',
                ],
                [Source.Sitemap]: [],
            }),
        ]).toEqual([
            ['/menu/', [Source.Links, Source.SearchConsole]],
            ['/oud/', [Source.Redirects]],
        ]);
    });
});

describe('the answer of an address', () => {
    it('is the page, the new address, or why it is gone', () => {
        const answerOf = (address: string, goesTo: string | null) =>
            describeAnswer(address, [], goesTo);
        expect(answerOf('/menu/', '/menu/')).toEqual({
            address: '/menu/',
            answer: Answer.Page,
            sources: [],
        });
        expect(answerOf('/oud/', '/nieuw/')).toEqual({
            address: '/oud/',
            answer: Answer.Moved,
            goesTo: '/nieuw/',
            sources: [],
        });
        expect(answerOf('/afhalen/dorp/', null)).toMatchObject({
            because: GoneBecause.AreaPage,
        });
        expect(answerOf('/product/oud/', null)).toMatchObject({
            because: GoneBecause.NoLongerSold,
        });
    });

    it('has to be the one of the plan', () => {
        const planned = new Map([['/oud/', '/nieuw/']]);
        const listed = (goesTo: string) => [describeAnswer('/oud/', [], goesTo)];
        expect(() =>
            requireSameRedirects(planned, listed('/nieuw/')),
        ).not.toThrow();
        expect(() =>
            requireSameRedirects(planned, listed('/anders/')),
        ).toThrow('/oud/');
    });
});

describe('the list in git', () => {
    it('holds only public pages, each once', () => {
        const known = addresses.map(({ address }) => address);
        expect(new Set(known).size).toBe(known.length);
        expect(known.map(publicAddress)).toEqual(known);
    });

    it('sends nobody to an address that is not a page', () => {
        const pages = new Set(
            addresses
                .filter(({ answer }) => answer === Answer.Page)
                .map(({ address }) => address),
        );
        expect(
            addresses
                .flatMap(({ goesTo }) => goesTo ?? [])
                .filter((goal) => !pages.has(goal)),
        ).toEqual([]);
    });

    it('has a reason at everything that is gone', () => {
        expect(
            addresses.filter(
                ({ answer, because }) =>
                    (answer === Answer.Gone) !== (because !== undefined),
            ),
        ).toEqual([]);
    });
});
