export const ONE_PROJECT = 'computer chromium';
export const LONGEST_CACHE_MS = 75_000;

interface Shown {
    readonly address: string;
}

export function dishPage({ address }: Shown): string {
    return `/product/${address}/`;
}

export function packagePage({ address }: Shown): string {
    return `/pakketten/${address}/`;
}

export function categoryPage({ address }: Shown): string {
    return `/product-category/${address}/`;
}
