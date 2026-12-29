import type { CartPackage } from '@minomarkt/shared/shapes/cart';
import type { LineChoice } from '@minomarkt/shared/shapes/choices';
import { ChoiceKind, DishUnit } from '@minomarkt/shared/values/catalogue';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { describe, expect, it, vi } from 'vitest';

import { chosenAnswers, pressChoice } from '~/features/dish/choice-state';
import {
    fillPackage,
    firstFaultyStep,
    goToStep,
    isStepDone,
    itemsToOrder,
    losePackageChoice,
    mostPackages,
    type PackageState,
    partsOf,
    pricePerPackage,
    settlePackage,
    startPackage,
    withDishesOf,
    withStepState,
} from '~/features/dish/package-state';

vi.mock('~/environment', () => ({ environment: {} }));

const SAUCE = sampleGroup(
    'sauce',
    [sampleChoice('garlic', { priceCents: 50 }), sampleChoice('samba')],
    { kind: ChoiceKind.Multiple },
);
const SIZE = sampleGroup('size', [
    sampleChoice('small', { startAnswer: true }),
    sampleChoice('large', { priceCents: 200 }),
]);
const DISHES = [
    sampleDish('kapsalon', { choiceGroups: [SAUCE] }),
    sampleDish('pizza', { choiceGroups: [SIZE] }),
    sampleDish('cola'),
];
const PACKAGE = samplePackage({
    items: [
        { dishId: 'cola', id: 'third', pieces: 2, position: 2 },
        { dishId: 'kapsalon', id: 'first', pieces: 2, position: 0 },
        { dishId: 'pizza', id: 'second', pieces: 1, position: 1 },
    ],
});
const PARTS = partsOf(PACKAGE, DISHES);

function choose(
    state: PackageState,
    index: number,
    choiceId: string,
): PackageState {
    const step = state.steps[index];
    const group = step?.dish.choiceGroups[0];
    if (step === undefined || group === undefined) {
        throw new Error(`There is no step ${index}.`);
    }
    return withStepState(
        state,
        index,
        pressChoice(step.dish, step.state, group, choiceId, []),
    );
}

function chosenAt(state: PackageState, index: number): string[] {
    const step = state.steps[index];
    return step
        ? chosenAnswers(step.dish, step.state).map(({ choiceId }) => choiceId)
        : [];
}

function answer(groupId: string, choiceId: string): LineChoice {
    return {
        choiceId,
        groupId,
        groupTitle: groupId,
        label: choiceId,
        priceCents: 0,
    };
}

function orderedLine(
    itemId: string,
    dishId: string,
    choices: LineChoice[] = [],
): CartPackage['lines'][number] {
    return {
        address: dishId,
        choices,
        depositCents: 0,
        dishId,
        googleId: dishId,
        id: itemId,
        itemId,
        maximumPieces: 20,
        name: dishId,
        photo: null,
        pieceCents: 1000,
        pieces: 1,
        position: 0,
        problems: [],
        totalCents: 1000,
        hasChoices: false,
        preorder: null,
        unit: DishUnit.Piece,
        wasPieceCents: null,
    };
}

describe('the steps of a package', () => {
    it('has a step per dish that asks something, in their order', () => {
        const { steps } = startPackage(PARTS, []);
        expect(steps.map(({ item }) => item.id)).toEqual(['first', 'second']);
    });

    it('stops a jump at the first step that is not finished', () => {
        const stopped = goToStep(startPackage(PARTS, []), 1, []);
        expect(stopped.groupId).toBe('sauce');
        expect(stopped.state.current).toBe(0);
        expect(stopped.state.steps[0]?.state.problems).toHaveLength(1);
    });

    it('goes on, marks the step done and keeps it when going back', () => {
        const chosen = choose(startPackage(PARTS, []), 0, 'garlic');
        const next = goToStep(chosen, 1, []);
        expect(next.groupId).toBeNull();
        expect(next.state.current).toBe(1);
        expect(isStepDone(next.state, 0)).toBe(true);

        const larger = choose(next.state, 1, 'large');
        const back = goToStep(larger, 0, []).state;
        expect(back.current).toBe(0);
        expect(chosenAt(back, 0)).toEqual(['garlic']);
        expect(chosenAt(back, 1)).toEqual(['large']);
    });

    it('orders every dish, also those without a step', () => {
        const chosen = choose(startPackage(PARTS, []), 0, 'garlic');
        expect(firstFaultyStep(chosen, 2, [])).toBeNull();
        expect(itemsToOrder(PARTS, chosen)).toEqual([
            {
                choices: [{ choiceIds: ['garlic'], groupId: 'sauce' }],
                itemId: 'first',
            },
            {
                choices: [{ choiceIds: ['small'], groupId: 'size' }],
                itemId: 'second',
            },
            { choices: [], itemId: 'third' },
        ]);
    });
});

describe('the price and the most packages', () => {
    it('counts an extra once for every piece of its dish', () => {
        const chosen = choose(
            choose(startPackage(PARTS, []), 0, 'garlic'),
            1,
            'large',
        );
        expect(pricePerPackage(3000, chosen.steps)).toBe(3300);
    });

    it('stays within the limits per dish and per order', () => {
        const room = {
            maxItems: 100,
            maxPerDish: 20,
            piecesPerDish: new Map<string, number>(),
        };
        expect(mostPackages(PARTS, room)).toBe(10);
        expect(mostPackages(PARTS, { ...room, maxItems: 12 })).toBe(2);
        expect(
            mostPackages(PARTS, {
                ...room,
                piecesPerDish: new Map([['cola', 14]]),
            }),
        ).toBe(3);
        expect(
            mostPackages(PARTS, {
                ...room,
                piecesPerDish: new Map([['salade', 100]]),
            }),
        ).toBe(1);
    });
});

describe('changing a package', () => {
    it('opens at the first lost choice', () => {
        const { lostGroupId, state } = fillPackage(
            PARTS,
            {
                lines: [
                    orderedLine('first', 'kapsalon', [
                        answer('sauce', 'garlic'),
                    ]),
                    orderedLine('second', 'pizza', [answer('size', 'gone')]),
                    orderedLine('third', 'cola'),
                ],
            },
            [],
        );
        expect(lostGroupId).toBe('size');
        expect(state.current).toBe(1);
        expect(chosenAt(state, 0)).toEqual(['garlic']);
        expect(isStepDone(state, 0)).toBe(true);
    });

    it('goes to the dish whose choice the server refused', () => {
        const chosen = choose(startPackage(PARTS, []), 0, 'garlic');
        const last = goToStep(chosen, 1, []).state;
        const lost = losePackageChoice(
            last,
            { choiceId: 'garlic', dishId: 'kapsalon', groupId: 'sauce' },
            [],
        );
        expect(lost.current).toBe(0);
        expect(chosenAt(lost, 0)).toEqual([]);
        expect(firstFaultyStep(lost, 2, [])?.groupId).toBe('sauce');
    });

    it('keeps the same choice of another dish, where it is not off', () => {
        const dishes = [
            sampleDish('kapsalon', { choiceGroups: [SAUCE] }),
            sampleDish('wrap', { choiceGroups: [SAUCE] }),
        ];
        const items = dishes.map(({ id }, position) => ({
            dishId: id,
            id,
            pieces: 1,
            position,
        }));
        const start = startPackage(partsOf({ items }, dishes), []);
        const chosen = choose(choose(start, 0, 'garlic'), 1, 'garlic');
        const off = { choiceId: 'garlic', dishId: 'wrap' };
        const lost = settlePackage(
            losePackageChoice(chosen, { ...off, groupId: 'sauce' }, []),
            [off],
            [],
        );
        expect(chosenAt(lost, 0)).toEqual(['garlic']);
        expect(chosenAt(lost, 1)).toEqual([]);
        expect(lost.current).toBe(1);
        expect(firstFaultyStep(choose(lost, 1, 'samba'), 2, [])).toBeNull();
    });
});

describe('a package whose dishes changed while its window is open', () => {
    it('takes the new dish into its step and drops what is sold out', () => {
        const soldOut = DISHES.map((dish) =>
            dish.id === 'pizza'
                ? {
                      ...dish,
                      choiceGroups: [
                          sampleGroup('size', [
                              sampleChoice('small', {
                                  available: false,
                                  startAnswer: true,
                              }),
                              sampleChoice('large', { priceCents: 200 }),
                          ]),
                      ],
                  }
                : dish,
        );
        const state = settlePackage(
            withDishesOf(startPackage(PARTS, []), partsOf(PACKAGE, soldOut)),
            [],
            [],
        );
        const step = state.steps.find(({ dish }) => dish.id === 'pizza');
        expect(step?.state.answers).toEqual([
            { choiceIds: ['large'], groupId: 'size' },
        ]);
    });
});
