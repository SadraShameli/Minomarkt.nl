import { describe, expect, it } from 'vitest';

import addresses from './addresses.json' with { type: 'json' };
import {
    Answer,
    describeAnswer,
    joinSources,
    locationsIn,
    newAtSwitch,
    printedCodesIn,
    publicAddress,
    redirectsIn,
    RedirectTable,
    REMOVED_BY_OWNER,
    requireSameRedirects,
    Source,
} from './join-addresses.ts';

const PLAN = `### The 22 redirects of today

| Old address | Goes to |
| --- | --- |
| \`/oud/\` | \`/nieuw/\` |
| \`/eerder/\` | \`/nu/\` |

### New redirects at the switch

| \`/straks/\` | \`/later/\` |
`;

describe('an address for the list', () => {
    it('keeps the path and the words of a campaign, and nothing else', () => {
        expect(
            [
                'https://shop.example.test/menu/',
                '/menu/?utm_source=qr&utm_medium=tas',
                '/producten/?_product_search&_paged=2',
            ].map(publicAddress),
        ).toEqual([
            '/menu/',
            '/menu/?utm_source=qr&utm_medium=tas',
            '/producten/',
        ]);
    });

    it('is no photo', () => {
        expect(
            publicAddress('/wp-content/uploads/2025/03/foto.jpg'),
        ).toBeNull();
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
    it('are the two tables of the plan, each by itself', () => {
        expect([...redirectsIn(PLAN, RedirectTable.AtSwitch)]).toEqual([
            ['/straks/', '/later/'],
        ]);
        expect([...redirectsIn(PLAN, RedirectTable.Today)]).toEqual([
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
                [Source.PrintedCodes]: printedCodesIn(
                    'card,url\nflyer,https://shop.example.test/welkom/?utm_source=qr&utm_medium=flyer\n',
                ),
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
            ['/welkom/?utm_source=qr&utm_medium=flyer', [Source.PrintedCodes]],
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
            because: REMOVED_BY_OWNER,
        });
    });

    it('is never only gone, except for a page the owner removed', () => {
        expect(() => describeAnswer('/product/oud/', [], null)).toThrow(
            '/product/oud/',
        );
    });

    it('is new at the switch only when the old shop has none', () => {
        expect(newAtSwitch('/oud/', [], null, '/nieuw/')).toEqual({
            address: '/oud/',
            answer: Answer.Moved,
            goesTo: '/nieuw/',
            isNewAtSwitch: true,
            sources: [],
        });
        expect(() => newAtSwitch('/oud/', [], '/oud/', '/nieuw/')).toThrow(
            '/oud/',
        );
    });

    it('has to be the one of the plan', () => {
        const planned = new Map([['/oud/', '/nieuw/']]);
        const listed = (goesTo: string) => [
            describeAnswer('/oud/', [], goesTo),
        ];
        expect(() =>
            requireSameRedirects(planned, listed('/nieuw/')),
        ).not.toThrow();
        expect(() => requireSameRedirects(planned, listed('/anders/'))).toThrow(
            '/oud/',
        );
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

    it('has nothing gone but what the owner removed', () => {
        expect(
            addresses.filter(
                ({ answer, because }) =>
                    (answer === Answer.Gone) !== (because === REMOVED_BY_OWNER),
            ),
        ).toEqual([]);
    });
});
