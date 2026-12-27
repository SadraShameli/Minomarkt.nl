import {
    type Dish,
    DishCard as DishCardShape,
} from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/shapes/measuring';
import * as z from 'zod';

import { canBeOrdered, DishCard } from '~/features/menu';
import { readMenu, readSettings } from '~/server/shop';
import { actionsOf } from '~/views/parts/actions';
import { LinkValue, ShopItemIds, Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import { answerOrNull } from '~/views/parts/shop-answer';
import type { BlockProps } from '~/views/types';

const Values = z.object({
    button: LinkValue,
    dishes: ShopItemIds,
    text: Words,
    title: Words,
});

export function shownDishes(
    ids: readonly string[],
    dishes: readonly Dish[],
): DishCardShape[] {
    return [...new Set(ids)].flatMap((wantedId) =>
        dishes
            .filter(
                (dish) =>
                    dish.id === wantedId &&
                    !dish.hiddenFromList &&
                    canBeOrdered(dish),
            )
            .map((dish) => DishCardShape.parse(dish)),
    );
}

export async function ProductSelection({ block }: BlockProps) {
    const { button, dishes: ids, text, title } = Values.parse(block);
    const [menuAnswer, settingsAnswer] = await Promise.all([
        readMenu(),
        readSettings(),
    ]);
    const menu = answerOrNull(menuAnswer);
    const settings = answerOrNull(settingsAnswer);
    const dishes = shownDishes(ids, menu?.dishes ?? []);
    if (settings === null || dishes.length === 0) {
        return null;
    }

    return (
        <Section actions={actionsOf([button])} text={text} title={title}>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,var(--spacing-size-190-220)),1fr))] gap-[11px] desktop:gap-4">
                {dishes.map((dish) => (
                    <li className="min-w-0" key={dish.id}>
                        <DishCard
                            depositMode={settings.ordering.depositMode}
                            dish={dish}
                            listName={ListName.ProductSelection}
                        />
                    </li>
                ))}
            </ul>
        </Section>
    );
}
