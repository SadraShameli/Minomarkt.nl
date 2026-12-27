import type { Id } from '@minomarkt/shared/shapes/basics';

import type { cremeSettings } from '~/content/designs/creme';
import type { Placement } from '~/features/menu-designs/kit/overflow/index';

import type { DesignSource } from '~/features/menu-designs/designs/design';

export type CremeSource = DesignSource<typeof cremeSettings>;
type CremeValues = CremeSource['values'];

export interface ScreenProps {
    readonly boxed: ReadonlySet<Id>;
    readonly source: CremeSource;
    readonly title: string;
}

export interface Trio {
    readonly columns: readonly (readonly Id[])[];
    readonly eyebrow: string;
    readonly key: string;
    readonly title: string;
}

export interface CremePlacement extends Placement {
    readonly trios: readonly Trio[];
}

function triosOf(values: CremeValues): Trio[] {
    return [
        {
            columns: [
                values.creme_trio_one_left_categories,
                values.creme_trio_one_middle_categories,
                values.creme_trio_one_right_categories,
            ],
            eyebrow: values.creme_trio_one_eyebrow,
            key: 'scherm-3',
            title: values.creme_trio_one_title,
        },
        {
            columns: [
                values.creme_trio_two_left_categories,
                values.creme_trio_two_middle_categories,
                values.creme_trio_two_right_categories,
            ],
            eyebrow: values.creme_trio_two_eyebrow,
            key: 'scherm-4',
            title: values.creme_trio_two_title,
        },
        {
            columns: [
                values.creme_trio_three_left_categories,
                values.creme_trio_three_middle_categories,
                values.creme_trio_three_right_categories,
            ],
            eyebrow: values.creme_trio_three_eyebrow,
            key: 'scherm-5',
            title: values.creme_trio_three_title,
        },
    ];
}

function withDrinks(
    trios: readonly Trio[],
    drinks: readonly Id[],
): readonly Trio[] {
    const last = trios.findLast(({ columns }) =>
        columns.some((column) => column.length > 0),
    );
    const free = last?.columns.findIndex((column) => column.length === 0) ?? -1;
    return free === -1
        ? trios
        : trios.map((trio) =>
              trio === last
                  ? { ...trio, columns: trio.columns.with(free, drinks) }
                  : trio,
          );
}

export function placeCategories(values: CremeValues): CremePlacement {
    const trios = triosOf(values);
    const drinks = values.creme_drinks_categories;
    const others = [
        ...values.creme_special_categories,
        ...values.creme_special_panel_categories,
        ...values.creme_classic_categories,
        ...values.creme_grill_left_categories,
        ...values.creme_grill_right_categories,
        ...values.creme_snacks_left_categories,
        ...values.creme_snacks_middle_categories,
        ...values.creme_snacks_right_categories,
    ];
    const placedOn = (shown: readonly Trio[]): Set<Id> =>
        new Set([...others, ...shown.flatMap(({ columns }) => columns.flat())]);
    const placed = placedOn(trios);
    const shown = drinks.some((id) => placed.has(id))
        ? trios
        : withDrinks(trios, drinks);

    return {
        boxedDishes: new Set([
            ...values.creme_grill_panel_products,
            ...values.creme_grill_box_products,
            ...values.creme_snacks_box_products,
        ]),
        placedCategories: placedOn(shown),
        trios: shown,
    };
}
