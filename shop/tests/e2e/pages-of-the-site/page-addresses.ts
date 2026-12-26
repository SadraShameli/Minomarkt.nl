import {
    articles,
    type Page,
    pages,
} from '../../../infra/start-data/data/pages.ts';

interface ShownPage {
    readonly address: string;
    readonly name: string;
}

const SCREENS_OF_A_VISITOR: readonly string[] = [
    '/account/',
    '/afrekenen/',
    '/cart/',
];

function isPublic({ password, state }: Page): boolean {
    return state.kind === 'published' && password === null;
}

export const PAGES_OF_VISITORS: readonly ShownPage[] = pages
    .filter(({ address }) => SCREENS_OF_A_VISITOR.includes(address))
    .map(({ address, title }) => ({ address, name: title }));

export const PUBLIC_PAGES: readonly ShownPage[] = [
    ...pages
        .filter(
            (page) =>
                isPublic(page) && !SCREENS_OF_A_VISITOR.includes(page.address),
        )
        .map(({ address, title }) => ({ address, name: title })),
    ...articles
        .filter(({ state }) => state.kind === 'published')
        .slice(0, 1)
        .map(({ address, title }) => ({
            address: `/kennisbank/${address}/`,
            name: title,
        })),
    { address: '/pakketten/', name: 'Pakketten' },
    { address: '/?s=pizza', name: 'Zoeken' },
];

export const PAGES_WITH_OTHER_ANSWER = [
    { address: '/besloten/', name: 'Besloten pagina', status: 200 },
    { address: '/dit-adres-is-er-niet/', name: 'Onbekend adres', status: 404 },
] as const;
