const QUERY_BLOCKS = [
    'knowledge-base',
    'menu-board',
    'product-overview',
] as const;

export function readsQuery(...contents: readonly unknown[]): boolean {
    const stored = JSON.stringify(contents);
    return QUERY_BLOCKS.some((slug) =>
        stored.includes(`"blockType":"${slug}"`),
    );
}
