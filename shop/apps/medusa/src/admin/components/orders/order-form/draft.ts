import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import type {
    ChoiceAnswers,
    OrderedChoices,
} from '@minomarkt/shared/shapes/choices';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';

import type { OrderMenu } from '../../../../workflows/staff-orders/shapes.ts';

export interface DraftDish {
    readonly choices: ChoiceAnswers;
    readonly dishId: string;
    readonly key: string;
    readonly kind: 'dish';
    readonly pieces: number;
}

export interface DraftPackage {
    readonly items: readonly {
        readonly choices: ChoiceAnswers;
        readonly itemId: string;
    }[];
    readonly key: string;
    readonly kind: 'package';
    readonly packageId: string;
    readonly pieces: number;
}

export type DraftLine = DraftDish | DraftPackage;

const CAN_BE_ORDERED: readonly DishAvailability[] = [
    DishAvailability.Available,
    DishAvailability.PreorderOpen,
];

export function canBeOrdered({ availability }: Dish): boolean {
    return CAN_BE_ORDERED.includes(availability);
}

export function startAnswers({
    choiceGroups,
}: Pick<Dish, 'choiceGroups'>): ChoiceAnswers {
    return choiceGroups.flatMap(({ choices, id }) => {
        const choiceIds = choices
            .filter(({ available, startAnswer }) => available && startAnswer)
            .map((choice) => choice.id);
        return choiceIds.length === 0 ? [] : [{ choiceIds, groupId: id }];
    });
}

export function answersFromOrder(
    choices: OrderedChoices,
): ChoiceAnswers | null {
    const answers = new Map<string, string[]>();
    for (const { choiceId, groupId } of choices) {
        if (choiceId === null || groupId === null) {
            return null;
        }
        answers.set(groupId, [...(answers.get(groupId) ?? []), choiceId]);
    }
    return [...answers].map(([groupId, choiceIds]) => ({
        choiceIds,
        groupId,
    }));
}

export function draftDish(dish: Dish): DraftDish {
    return {
        choices: startAnswers(dish),
        dishId: dish.id,
        key: crypto.randomUUID(),
        kind: 'dish',
        pieces: 1,
    };
}

export function draftPackage(
    { id, items }: Package,
    { dishes }: OrderMenu,
): DraftPackage {
    return {
        items: items.map(({ dishId, id: itemId }) => {
            const dish = dishes.find((one) => one.id === dishId);
            return {
                choices: dish === undefined ? [] : startAnswers(dish),
                itemId,
            };
        }),
        key: crypto.randomUUID(),
        kind: 'package',
        packageId: id,
        pieces: 1,
    };
}

export function toOrder(lines: readonly DraftLine[]) {
    return {
        dishes: lines.flatMap((line) =>
            line.kind === 'dish'
                ? [
                      {
                          choices: line.choices,
                          dishId: line.dishId,
                          pieces: line.pieces,
                      },
                  ]
                : [],
        ),
        packages: lines.flatMap((line) =>
            line.kind === 'package'
                ? [
                      {
                          items: line.items,
                          packageId: line.packageId,
                          pieces: line.pieces,
                      },
                  ]
                : [],
        ),
    };
}

export function allergenIdsOf(
    { dishes }: OrderMenu,
    names: readonly string[],
): string[] {
    const wanted = new Set(names);
    const terms = dishes.flatMap(({ choiceGroups, terms: own }) => [
        ...own,
        ...choiceGroups.flatMap(({ choices }) =>
            choices.flatMap(({ allergens }) => allergens),
        ),
    ]);
    return [
        ...new Set(
            terms.filter(({ name }) => wanted.has(name)).map(({ id }) => id),
        ),
    ];
}
