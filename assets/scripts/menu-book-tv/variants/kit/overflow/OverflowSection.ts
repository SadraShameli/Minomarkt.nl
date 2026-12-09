import type { MenuItem } from '~/scripts/menu-book-tv/menu';

export interface OverflowSection {
    categoryId: number;
    compact: boolean;
    title: string;
    items: readonly MenuItem[];
}
