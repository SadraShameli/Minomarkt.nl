import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, MenuNow } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { replaceEqualDeep } from '@tanstack/react-query';

export interface PresentMenu {
    readonly asked: readonly Id[];
    readonly menu: MenuNow;
}

interface Known {
    readonly id: Id;
}

const GONE_DISH = { availability: DishAvailability.SoldOut } as const;
const NOT_AVAILABLE = { available: false } as const;

function renew<Shown extends Known>(shown: Shown, now: object): Shown {
    const known = Object.entries<unknown>({ ...now }).filter(([name]) =>
        Object.hasOwn(shown, name),
    );
    return replaceEqualDeep(shown, { ...shown, ...Object.fromEntries(known) });
}

function withId<Item extends Known>(
    items: readonly Item[],
    { id }: Known,
): Item | undefined {
    return items.find((item) => item.id === id);
}

export function dishWithNow<Shown extends Known>(
    shown: Shown,
    present: null | PresentMenu,
): Shown {
    if (present?.asked.includes(shown.id) !== true) {
        return shown;
    }
    const now = withId(present.menu.dishes, shown);
    if (now === undefined) {
        return renew(shown, GONE_DISH);
    }
    const { choiceGroups: _, ...dish } = now;
    return renew(shown, dish);
}

export function packageWithNow<Shown extends Known>(
    shown: Shown,
    present: null | PresentMenu,
): Shown {
    return present?.asked.includes(shown.id) === true
        ? renew(shown, withId(present.menu.packages, shown) ?? NOT_AVAILABLE)
        : shown;
}

export function windowDishWithNow<Shown extends Pick<Dish, 'choiceGroups' | 'id'>>(
    shown: Shown,
    present: null | PresentMenu,
): Shown {
    const now = present && withId(present.menu.dishes, shown);
    if (!now) {
        return dishWithNow(shown, present);
    }
    const choiceGroups = shown.choiceGroups.map((group) => {
        const choices = withId(now.choiceGroups, group)?.choices ?? [];
        return {
            ...group,
            choices: group.choices.map((choice) =>
                renew(choice, withId(choices, choice) ?? NOT_AVAILABLE),
            ),
        };
    });
    return replaceEqualDeep(shown, {
        ...dishWithNow(shown, present),
        choiceGroups,
    });
}
