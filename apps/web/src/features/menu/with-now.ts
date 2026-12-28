import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    Dish,
    DishCardNow,
    DishNow,
    PackageNow,
} from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { replaceEqualDeep } from '@tanstack/react-query';

export interface PresentAnswer {
    readonly asked: null | readonly Id[];
    readonly dishes: readonly (DishCardNow | DishNow)[];
    readonly packages: readonly PackageNow[];
}

interface Known {
    readonly id: Id;
}

const CHOICES = 'choiceGroups';
const GONE_DISH = { availability: DishAvailability.SoldOut } as const;
const NOT_AVAILABLE = { available: false } as const;

function renew<Shown extends Known>(shown: Shown, now: object): Shown {
    const known = Object.entries<unknown>({ ...now }).filter(
        ([name]) => name !== CHOICES && Object.hasOwn(shown, name),
    );
    return replaceEqualDeep(shown, { ...shown, ...Object.fromEntries(known) });
}

function withId<Item extends Known>(
    items: readonly Item[],
    { id }: Known,
): Item | undefined {
    return items.find((item) => item.id === id);
}

function answerAbout(
    { id }: Known,
    present: readonly PresentAnswer[],
): PresentAnswer | undefined {
    return present.find(({ asked }) => asked?.includes(id) ?? true);
}

export function isOfNow(
    shown: Known,
    present: readonly PresentAnswer[],
): boolean {
    return answerAbout(shown, present) !== undefined;
}

export function dishNow(
    id: Id,
    present: readonly PresentAnswer[],
): DishCardNow | null | undefined {
    const answer = answerAbout({ id }, present);
    return answer && (withId(answer.dishes, { id }) ?? null);
}

export function dishWithNow<Shown extends Known>(
    shown: Shown,
    present: readonly PresentAnswer[],
): Shown {
    const answer = answerAbout(shown, present);
    if (answer === undefined) {
        return shown;
    }
    return renew(shown, withId(answer.dishes, shown) ?? GONE_DISH);
}

export function packageWithNow<Shown extends Known>(
    shown: Shown,
    present: readonly PresentAnswer[],
): Shown {
    const answer = answerAbout(shown, present);
    return answer === undefined
        ? shown
        : renew(shown, withId(answer.packages, shown) ?? NOT_AVAILABLE);
}

export function windowDishWithNow<
    Shown extends Pick<Dish, 'choiceGroups' | 'id'>,
>(shown: Shown, present: readonly PresentAnswer[]): Shown {
    const now = withId(answerAbout(shown, present)?.dishes ?? [], shown);
    const renewed = dishWithNow(shown, present);
    if (now === undefined || !(CHOICES in now)) {
        return renewed;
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
    return replaceEqualDeep(shown, { ...renewed, choiceGroups });
}
