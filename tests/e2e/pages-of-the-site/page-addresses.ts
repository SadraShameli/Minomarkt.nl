import type { FoundPages } from '../fixtures/found-pages.ts';

export interface ShownPage {
    readonly address: string;
    readonly name: string;
    readonly status: number;
}

const OK = 200;
const NOT_FOUND = 404;

const PAGES_OF_VISITORS: readonly ShownPage[] = [
    { address: '/account/', name: 'Account', status: OK },
    { address: '/afrekenen/', name: 'Afrekenen', status: OK },
    { address: '/winkelmandje/', name: 'Winkelmandje', status: OK },
];

const FIXED_PAGES: readonly ShownPage[] = [
    { address: '/aanbiedingen/', name: 'Aanbiedingen', status: OK },
    { address: '/pakketten/', name: 'Pakketten', status: OK },
    { address: '/zoeken/?zoek=pizza', name: 'Zoeken', status: OK },
];

const UNKNOWN: ShownPage = {
    address: '/dit-adres-is-er-niet/',
    name: 'Onbekend adres',
    status: NOT_FOUND,
};

export async function readPublicPages(
    pages: FoundPages,
): Promise<readonly ShownPage[]> {
    const kinds = new Map<string, ShownPage>();
    for (const { address, blocks, title } of await pages.open()) {
        const kind = blocks[0]?.blockType ?? 'text';
        const isOfVisitor = PAGES_OF_VISITORS.some(
            (page) => page.address === address,
        );
        if (!isOfVisitor && !kinds.has(kind)) {
            kinds.set(kind, { address, name: title, status: OK });
        }
    }
    const article = (await pages.articles()).find(
        ({ isInvented, isPublished }) => isPublished && !isInvented,
    );
    return [
        ...kinds.values(),
        ...(article
            ? [{ address: article.address, name: article.title, status: OK }]
            : []),
        ...FIXED_PAGES,
    ];
}

export async function readAllPages(
    pages: FoundPages,
): Promise<readonly ShownPage[]> {
    return [...(await readPublicPages(pages)), ...PAGES_OF_VISITORS, UNKNOWN];
}
