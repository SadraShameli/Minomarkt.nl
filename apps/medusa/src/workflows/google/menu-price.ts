import { lowestPrice, toEuros } from '@minomarkt/money';
import type { Cents } from '@minomarkt/shared/shapes/basics';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

import { MenuFault, throwMenuFault } from './menu-fault';

const CURRENCY = 'EUR';
export const NANOS_PER_CENT = 10_000_000;

type PricedDish = Pick<
    Dish,
    'choiceGroups' | 'id' | 'name' | 'offer' | 'priceCents' | 'requiredCents'
>;

type Answers = readonly [Choice, ...Choice[]];

export interface MenuPrice {
    readonly choice: string | null;
    readonly priceCents: Cents;
}

export interface GoogleMoney {
    readonly currencyCode: typeof CURRENCY;
    readonly nanos: number;
    readonly units: string;
}

export function moneyOf(cents: Cents): GoogleMoney {
    const [units = '', parts = ''] = toEuros(cents).split('.', 2);
    return {
        currencyCode: CURRENCY,
        nanos: Number(parts) * NANOS_PER_CENT,
        units,
    };
}

function answersByPrice(dish: PricedDish, group: ChoiceGroup): Answers {
    const [cheapest, ...others] = group.choices
        .filter(({ available }) => available)
        .toSorted((one, other) => one.priceCents - other.priceCents);
    const hasOnePrice =
        group.shownWhen === null &&
        group.kind === ChoiceKind.Single &&
        group.minimum <= 1;
    return cheapest && hasOnePrice
        ? [cheapest, ...others]
        : throwMenuFault(MenuFault.NoFixedPrice, dish);
}

function differenceOf(answers: Answers): Cents {
    const [cheapest] = answers;
    return (answers.at(-1) ?? cheapest).priceCents - cheapest.priceCents;
}

function findDriver(groups: readonly Answers[]): Answers | null {
    return groups.reduce<Answers | null>(
        (widest, answers) =>
            differenceOf(answers) > (widest ? differenceOf(widest) : 0)
                ? answers
                : widest,
        null,
    );
}

export function menuPricesOf(
    dish: PricedDish,
): readonly [MenuPrice, ...MenuPrice[]] {
    const lowestCents = lowestPrice(dish);
    if (lowestCents === null) {
        return throwMenuFault(MenuFault.NoFixedPrice, dish);
    }
    const groups = dish.choiceGroups
        .filter(({ required }) => required)
        .map((group) => answersByPrice(dish, group));
    const driver = findDriver(groups);
    if (driver === null) {
        return [{ choice: null, priceCents: lowestCents }];
    }
    const [cheapest, ...others] = driver;
    const toPrice = ({ label, priceCents }: Choice): MenuPrice => ({
        choice: label,
        priceCents: lowestCents + priceCents - cheapest.priceCents,
    });
    return [toPrice(cheapest), ...others.map(toPrice)];
}
