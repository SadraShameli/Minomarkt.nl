import type {
    LayoutValues,
    MenuDesignData,
} from '~/scripts/menu-book-tv/types';

import type { MenuVariantKey } from './MenuVariantKey';

export class MenuDesign {
    constructor(private readonly data: MenuDesignData) {}

    get key(): string {
        return this.data.slug;
    }

    get title(): string {
        return this.data.title;
    }

    get variant(): MenuVariantKey {
        return this.data.variant;
    }

    get values(): LayoutValues {
        return this.data.values;
    }

    get documentStem(): string {
        return `menu-${this.data.slug}`;
    }

    screenId(screenKey: string): string {
        return `${this.data.slug}:${screenKey}`;
    }

    ownsScreen(screenId: string): boolean {
        return screenId.startsWith(`${this.data.slug}:`);
    }

    fileStem(screenKey: string): string {
        return `${this.documentStem}-${screenKey}`;
    }
}
