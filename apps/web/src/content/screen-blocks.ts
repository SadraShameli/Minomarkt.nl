export const SCREEN_BLOCKS: readonly string[] = [
    'account-dashboard',
    'cart',
    'checkout',
    'menu-board',
    'product-overview',
    'welcome-offer',
];

export const PageBlock = {
    Catering: 'catering',
    Contact: 'contact',
    Home: 'home',
} as const;

const NOT_IN_TEXT: ReadonlySet<string> = new Set([
    ...SCREEN_BLOCKS,
    ...Object.values(PageBlock),
]);

export function mayStandInText(slug: string): boolean {
    return !NOT_IN_TEXT.has(slug);
}
