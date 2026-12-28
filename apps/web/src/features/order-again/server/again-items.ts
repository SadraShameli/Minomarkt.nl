import 'server-only';

import { checkChoices } from '@minomarkt/shared/choices/check-choices';
import { mustChoose } from '@minomarkt/shared/choices/must-choose';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import type { OrderLine } from '@minomarkt/shared/shapes/order';

import {
    canBeOrdered,
    type SeenAgain,
    type SeenDish,
    seenDish,
} from '~/features/menu';
import {
    packageWithNow,
    type PresentAnswer,
    windowDishWithNow,
} from '~/features/menu/with-now';
import {
    type OrderAccess,
    readItemsNow,
    readMenu,
    readOrder,
} from '~/server/shop';

interface MenuOfNow {
    readonly dishes: ReadonlyMap<Id, Dish>;
    readonly packages: ReadonlyMap<Id, Package>;
}

function answersOf({ choices }: OrderLine): ChoiceAnswers | null {
    const answers = new Map<Id, Id[]>();
    for (const { choiceId, groupId } of choices) {
        if (choiceId === null || groupId === null) {
            return null;
        }
        answers.set(groupId, [...(answers.get(groupId) ?? []), choiceId]);
    }
    return [...answers].map(([groupId, choiceIds]) => ({ choiceIds, groupId }));
}

function dishAgain(line: OrderLine, { dishes }: MenuOfNow): SeenDish | null {
    const dish = dishes.get(line.dishId ?? '');
    const answers = answersOf(line);
    if (dish === undefined || answers === null || !canBeOrdered(dish)) {
        return null;
    }
    const { choices, problems } = checkChoices(dish, answers, []);
    return problems.length === 0 ? seenDish(dish, choices, true) : null;
}

function packageAgain(
    copy: readonly OrderLine[],
    menu: MenuOfNow,
): SeenAgain | null {
    const offered = menu.packages.get(copy[0]?.package?.packageId ?? '');
    if (!offered?.available || offered.items.length !== copy.length) {
        return null;
    }
    const dishes = offered.items.flatMap((item) => {
        const line = copy.find(
            (one) =>
                one.package?.itemId === item.id &&
                one.dishId === item.dishId &&
                one.pieces === item.pieces,
        );
        const dish = line && dishAgain(line, menu);
        return dish ? [{ ...dish, itemId: item.id, pieces: item.pieces }] : [];
    });
    return dishes.length < copy.length
        ? null
        : {
              offered: {
                  ...offered,
                  dishes,
                  hasChoices: offered.items.some(({ dishId }) => {
                      const dish = menu.dishes.get(dishId);
                      return dish !== undefined && mustChoose(dish);
                  }),
                  isPriceOfNow: true,
              },
              pieces: 1,
          };
}

function looseAgain(line: OrderLine, menu: MenuOfNow): SeenAgain[] {
    const dish = dishAgain(line, menu);
    return dish === null ? [] : [{ dish, pieces: line.pieces }];
}

export async function readAgainItems(
    order: OrderAccess,
): Promise<readonly SeenAgain[] | Refusal> {
    const [view, menu] = await Promise.all([readOrder(order), readMenu()]);
    if (isProblem(view)) {
        return view;
    }
    if (isProblem(menu)) {
        return menu;
    }
    const lines = view.lines.filter(({ pieces }) => pieces > 0);
    const ids = [
        ...new Set(
            lines.flatMap(({ dishId, package: ordered }) => [
                ...(dishId === null ? [] : [dishId]),
                ...(ordered?.packageId ? [ordered.packageId] : []),
            ]),
        ),
    ];
    if (ids.length === 0) {
        return [];
    }
    const now = await readItemsNow(ids);
    if (isProblem(now)) {
        return now;
    }
    const present: PresentAnswer[] = [{ asked: ids, ...now }];
    const known = new Set(ids);
    const ofNow: MenuOfNow = {
        dishes: new Map(
            menu.dishes
                .filter(({ id }) => known.has(id))
                .map((dish) => [dish.id, windowDishWithNow(dish, present)]),
        ),
        packages: new Map(
            menu.packages
                .filter(({ id }) => known.has(id))
                .map((offered) => [
                    offered.id,
                    packageWithNow(offered, present),
                ]),
        ),
    };
    const seen = new Set<Id>();
    return lines.flatMap((line): SeenAgain[] => {
        if (line.package === null) {
            return looseAgain(line, ofNow);
        }
        const { key } = line.package;
        if (seen.has(key)) {
            return [];
        }
        seen.add(key);
        const copy = lines.filter((one) => one.package?.key === key);
        const whole = packageAgain(copy, ofNow);
        return whole === null
            ? copy.flatMap((one) => looseAgain(one, ofNow))
            : [whole];
    });
}
