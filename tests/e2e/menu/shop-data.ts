import { TermKind } from '@minomarkt/shared/values/catalogue';

export const ONE_PROJECT = 'computer chromium';
export const LONGEST_CACHE_MS = 75_000;

export const TERM_FOLDERS = {
    [TermKind.Allergen]: 'allergeen',
    [TermKind.Diet]: 'dieet',
    [TermKind.Ingredient]: 'ingredient',
} as const satisfies Readonly<Record<TermKind, string>>;

interface Shown {
    readonly address: string;
}

export function dishPage({ address }: Shown): string {
    return `/gerecht/${address}/`;
}

export function packagePage({ address }: Shown): string {
    return `/pakketten/${address}/`;
}

export function categoryPage({ address }: Shown): string {
    return `/categorie/${address}/`;
}

export function termPage({
    address,
    kind,
}: Shown & { readonly kind: TermKind }): string {
    return `/${TERM_FOLDERS[kind]}/${address}/`;
}
