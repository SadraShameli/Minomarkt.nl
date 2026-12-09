import type { MenuIndex } from '~/scripts/menu-book-tv/menu';

export interface LayoutScreenProps<Config> {
    config: Config;
    menu: MenuIndex;
}
