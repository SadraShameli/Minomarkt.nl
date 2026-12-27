import type { Id } from '@minomarkt/shared/shapes/basics';

import type { tableSettings } from '~/content/designs/table';
import { SCREEN_FORMATS } from '~/features/menu-designs/format/screen-format';
import { unplacedCategories } from '~/features/menu-designs/kit/overflow/index';
import { word } from '~/features/menu-designs/words';

import {
    defineDesign,
    DesignKey,
    DesignPurpose,
    type DesignSource,
} from '~/features/menu-designs/designs/design';
import { GrillCard } from './grill-card';
import { KapsalonCard } from './kapsalon-card';

type TableSource = DesignSource<typeof tableSettings>;

function placedOn({ values }: TableSource): Id[] {
    return [
        ...values.table_grill_categories,
        ...values.table_kapsalon_categories,
        ...values.table_second_categories,
        ...values.table_drinks_categories,
    ];
}

function boxedOn({ values }: TableSource): ReadonlySet<Id> {
    return new Set([
        ...values.table_grill_box_products,
        ...values.table_kapsalon_box_products,
    ]);
}

export const table = defineDesign<typeof tableSettings>({
    format: SCREEN_FORMATS.a5Portrait,
    key: DesignKey.Table,
    onlyKinds: (source) => {
        const placed = new Set(placedOn(source));
        const isWhole =
            unplacedCategories(source.menu, {
                boxedDishes: boxedOn(source),
                placedCategories: placed,
            }).length === 0;
        return isWhole
            ? []
            : source.menu.categoriesById([...placed]).map(({ name }) => name);
    },
    purpose: DesignPurpose.Print,
    screens: (source) => {
        const { menu, values } = source;
        const boxed = boxedOn(source);
        return [
            {
                content: <GrillCard boxed={boxed} source={source} />,
                key: 'grill',
                title:
                    menu.title(values.table_grill_categories) ||
                    word('table_grill_card'),
            },
            {
                content: <KapsalonCard boxed={boxed} source={source} />,
                key: 'kapsalon',
                title:
                    menu.title(values.table_kapsalon_categories) ||
                    word('table_kapsalon_card'),
            },
        ];
    },
    sizeWord: 'size_a5_portrait',
});
