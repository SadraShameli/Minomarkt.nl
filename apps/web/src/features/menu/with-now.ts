import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, MenuNow } from '@minomarkt/shared/shapes/catalogue';
import { replaceEqualDeep } from '@tanstack/react-query';

interface Known {
    readonly id: Id;
}

function renew<Shown extends Known>(
    shown: Shown,
    present: readonly Known[],
): Shown {
    const now = present.find(({ id }) => id === shown.id);
    if (now === undefined) {
        return shown;
    }
    const known = Object.entries<unknown>({ ...now }).filter(([name]) =>
        Object.hasOwn(shown, name),
    );
    return replaceEqualDeep(shown, { ...shown, ...Object.fromEntries(known) });
}

export function dishWithNow<Shown extends Known>(
    shown: Shown,
    menu: MenuNow | null,
): Shown {
    if (menu === null) {
        return shown;
    }
    return renew(
        shown,
        menu.dishes.map(({ choiceGroups: _, ...dish }) => dish),
    );
}

export function packageWithNow<Shown extends Known>(
    shown: Shown,
    menu: MenuNow | null,
): Shown {
    return menu === null ? shown : renew(shown, menu.packages);
}

export function windowDishWithNow<Shown extends Pick<Dish, 'choiceGroups' | 'id'>>(
    shown: Shown,
    menu: MenuNow | null,
): Shown {
    const groups =
        menu?.dishes.find(({ id }) => id === shown.id)?.choiceGroups ?? [];
    const choiceGroups = shown.choiceGroups.map((group) => {
        const { choices } = groups.find(({ id }) => id === group.id) ?? {};
        return choices === undefined
            ? group
            : {
                  ...group,
                  choices: group.choices.map((choice) =>
                      renew(choice, choices),
                  ),
              };
    });
    return replaceEqualDeep(shown, {
        ...dishWithNow(shown, menu),
        choiceGroups,
    });
}
