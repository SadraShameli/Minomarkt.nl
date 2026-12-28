import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    ChoiceKind,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';

import type { CatalogueMaker, OwnDish } from '../fixtures/catalogue-maker.ts';
import { ownName } from '../fixtures/catalogue-maker.ts';
import type { FoundMenu } from '../fixtures/found-menu.ts';
import { test as base } from '../fixtures/shop.ts';

const LONGEST_MS = 300_000;

export const CENTS = {
    Discount: 100,
    Drink: 215,
    Filled: 235,
    Onion: 55,
    Other: 1283,
    Pizza: 1137,
    Thick: 60,
} as const;

interface OwnTerm {
    readonly id: string;
    readonly name: string;
}

interface OwnMenu {
    readonly gluten: OwnTerm;
    readonly mildRoll: Dish;
    readonly milk: OwnTerm;
    readonly otherPizza: Dish;
    readonly pair: OwnDish;
    readonly pizza: Dish;
    readonly plain: Dish;
    readonly potato: Dish;
    readonly roll: Dish;
    readonly rollWithPlain: OwnDish;
}

async function makePizzas(make: CatalogueMaker) {
    const cheese = await make.term(TermKind.Ingredient);
    const base = await make.group({
        choices: [
            { label: 'Dun' },
            { label: 'Dik', priceCents: CENTS.Thick },
            {
                ingredientId: cheese.id,
                label: 'Gevulde rand',
                priceCents: CENTS.Filled,
            },
        ],
        title: 'Bodem',
    });
    const extra = await make.group({
        choices: [
            { label: 'Ui', priceCents: CENTS.Onion },
            { label: 'Paprika', priceCents: CENTS.Onion },
        ],
        isRequired: false,
        kind: ChoiceKind.Multiple,
        maximum: 2,
        minimum: 0,
        title: 'Extra beleg',
    });
    const drink = await make.group({
        choices: [
            { label: 'Ja, graag' },
            { isPreselected: true, label: 'Nee' },
        ],
        isRequired: false,
        minimum: 0,
        title: 'Drankje erbij?',
    });
    const which = await make.group({
        choices: [
            { label: 'Limonade', priceCents: CENTS.Drink },
            { label: 'Bronwater', priceCents: CENTS.Drink },
        ],
        shownWhen: {
            choice_ids: drink.choices.slice(0, 1).map(({ id }) => id),
            group_id: drink.id,
        },
        title: 'Welk drankje?',
    });
    const pizza = await make.dish({
        change: { term_ids: [cheese.id] },
        name: ownName('Verzonnen pizza'),
        priceCents: CENTS.Pizza,
    });
    const otherPizza = await make.dish({
        name: ownName('Verzonnen andere'),
        priceCents: CENTS.Other,
    });
    await make.useGroups(pizza, [base, extra, drink, which]);
    await make.useGroups(otherPizza, [base]);
    const pair = await make.package(
        [
            { amount: 1, dish: pizza },
            { amount: 1, dish: otherPizza },
        ],
        { discountCents: CENTS.Discount, rule: PriceRule.FixedDiscount },
    );
    return { extra, otherPizza, pair, pizza };
}

async function makeOwnMenu(menu: FoundMenu): Promise<OwnMenu> {
    const make = await menu.open();
    const gluten = await make.term(TermKind.Allergen);
    const milk = await make.term(TermKind.Allergen);
    const { extra, otherPizza, pair, pizza } = await makePizzas(make);
    const sauce = await make.group({
        choices: [
            { allergenIds: [milk.id], label: 'Muntsaus' },
            { label: 'Pepersaus' },
            { label: 'Zonder saus' },
        ],
        title: 'Saus',
    });
    const filling = await make.group({
        choices: [
            { isPreselected: true, label: 'Mais' },
            { isPreselected: true, label: 'Olijven' },
            { label: 'Rode kool' },
            { label: 'Gebakken ui' },
        ],
        kind: ChoiceKind.Multiple,
        maximum: 3,
        minimum: 2,
        title: 'Vulling',
    });
    const roll = await make.dish({
        change: { term_ids: [gluten.id, milk.id] },
        name: ownName('Verzonnen rol'),
    });
    await make.useGroups(roll, [sauce, extra]);
    const mildRoll = await make.dish({
        change: { term_ids: [gluten.id] },
        name: ownName('Verzonnen milde rol'),
    });
    await make.useGroups(mildRoll, [sauce]);
    const potato = await make.dish({ name: ownName('Verzonnen aardappel') });
    await make.useGroups(potato, [filling]);
    const plain = await make.dish();
    const rollWithPlain = await make.package(
        [
            { amount: 1, dish: roll },
            { amount: 1, dish: plain },
        ],
        { discountCents: CENTS.Discount, rule: PriceRule.FixedDiscount },
    );
    return {
        gluten,
        mildRoll: await menu.shown(mildRoll),
        milk,
        otherPizza: await menu.shown(otherPizza),
        pair,
        pizza: await menu.shown(pizza),
        plain: await menu.shown(plain),
        potato: await menu.shown(potato),
        roll: await menu.shown(roll),
        rollWithPlain,
    };
}

export const test = base.extend<object, { own: OwnMenu }>({
    own: [
        async ({ menu }, use) => {
            await use(await makeOwnMenu(menu));
        },
        { scope: 'worker', timeout: LONGEST_MS },
    ],
});

export { expect } from '../fixtures/shop.ts';
