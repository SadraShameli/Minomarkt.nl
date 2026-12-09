import type { MenuVariantKey } from '~/scripts/menu-book-tv/menu';

import { UnknownVariantError } from '~/scripts/menu-book-tv/errors';
import { ClassicVariant } from '~/scripts/menu-book-tv/variants/classic';
import { CremeVariant } from '~/scripts/menu-book-tv/variants/creme';
import { GrillMenuVariant } from '~/scripts/menu-book-tv/variants/grillmenu';
import { MenuCardVariant } from '~/scripts/menu-book-tv/variants/menucard';
import { TableMenuVariant } from '~/scripts/menu-book-tv/variants/table';
import { TrifoldVariant } from '~/scripts/menu-book-tv/variants/trifold';

import type { MenuVariant } from './MenuVariant';

export const MENU_VARIANTS: readonly MenuVariant[] = [
    new ClassicVariant(),
    new CremeVariant(),
    new TrifoldVariant(),
    new TableMenuVariant(),
    new GrillMenuVariant(),
    new MenuCardVariant(),
];

const BY_KEY = new Map(MENU_VARIANTS.map((variant) => [variant.key, variant]));

export function variantFor(key: MenuVariantKey): MenuVariant {
    const variant = BY_KEY.get(key);
    if (variant === undefined) {
        throw new UnknownVariantError(key);
    }
    return variant;
}
