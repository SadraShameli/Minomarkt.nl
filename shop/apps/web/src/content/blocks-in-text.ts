import { blocks } from '~/content/lists/made';

const WHOLE_PAGE_BLOCKS: readonly string[] = [
    'account-dashboard',
    'cart',
    'checkout',
    'menu-board',
    'product-overview',
    'welcome-offer',
];

export const blocksInText = blocks.filter(
    ({ slug }) => !WHOLE_PAGE_BLOCKS.includes(slug),
);
