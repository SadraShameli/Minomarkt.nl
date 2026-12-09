import type { MenuItem } from '~/scripts/menu-book-tv/menu';
import type { MenuSubsection } from '~/scripts/menu-book-tv/types';

export interface CategorySection {
    category: MenuSubsection;
    items: readonly MenuItem[];
}
