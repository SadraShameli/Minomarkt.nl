import { priceOfPiece } from '@minomarkt/money';
import { mustChoose } from '@minomarkt/shared/choices/must-choose';
import type { Cents, Id } from '@minomarkt/shared/shapes/basics';
import type { CartPackage, PackageOrder } from '@minomarkt/shared/shapes/cart';
import type { Package, PackageItem } from '@minomarkt/shared/shapes/catalogue';
import type { LineChoices } from '@minomarkt/shared/shapes/choices';

import { seenDish, type SeenPackage } from '~/features/menu';

import {
    avoidAllergens,
    checkState,
    type ChoiceState,
    chosenAnswers,
    fillChoices,
    firstLostGroup,
    loseChoice,
    seeLostChoices,
    startChoices,
    withoutChoices,
} from './choice-state';
import type { WindowDish } from './window-shapes';

export interface PackagePart {
    readonly dish: WindowDish;
    readonly item: PackageItem;
}

export interface PackageStep extends PackagePart {
    readonly state: ChoiceState;
}

export interface PackageState {
    readonly current: number;
    readonly reached: number;
    readonly steps: readonly PackageStep[];
}

export interface FaultyStep {
    readonly groupId: Id;
    readonly state: PackageState;
}

export interface ChoiceOff {
    readonly choiceId: Id;
    readonly dishId: Id;
}

export interface RoomInOrder {
    readonly maxItems: number;
    readonly maxPerDish: number;
    readonly piecesPerDish: ReadonlyMap<Id, number>;
}

type AvoidedIds = readonly Id[];

export function partsOf(
    { items }: Pick<Package, 'items'>,
    dishes: readonly WindowDish[],
): PackagePart[] {
    return items
        .toSorted((one, other) => one.position - other.position)
        .flatMap((item) => {
            const dish = dishes.find(({ id }) => id === item.dishId);
            return dish ? [{ dish, item }] : [];
        });
}

function choicesPerItem({
    lines,
}: Pick<CartPackage, 'lines'>): Map<Id, LineChoices> {
    return new Map(lines.map(({ choices, itemId }) => [itemId, choices]));
}

function seeStep(state: PackageState, index: number): PackageState {
    return {
        current: index,
        reached: Math.max(state.reached, index),
        steps: state.steps.map((step, place) =>
            place === index
                ? { ...step, state: seeLostChoices(step.state) }
                : step,
        ),
    };
}

export function startPackage(
    parts: readonly PackagePart[],
    avoidedIds: AvoidedIds,
): PackageState {
    return {
        current: 0,
        reached: 0,
        steps: parts
            .filter(({ dish }) => mustChoose(dish))
            .map((part) => ({
                ...part,
                state: startChoices(part.dish, avoidedIds),
            })),
    };
}

export function fillPackage(
    parts: readonly PackagePart[],
    ordered: Pick<CartPackage, 'lines'>,
    avoidedIds: AvoidedIds,
): { readonly lostGroupId: Id | null; readonly state: PackageState } {
    const choices = choicesPerItem(ordered);
    const steps = parts
        .filter(({ dish }) => mustChoose(dish))
        .map((part) => ({
            ...part,
            state: fillChoices(
                part.dish,
                choices.get(part.item.id) ?? [],
                avoidedIds,
            ),
        }));
    const lost = steps.map(({ dish, state }) => firstLostGroup(dish, state));
    const first = Math.max(
        0,
        lost.findIndex((groupId) => groupId !== null),
    );
    return {
        lostGroupId: lost[first] ?? null,
        state: seeStep({ current: 0, reached: steps.length, steps }, first),
    };
}

export function withDishesOf(
    state: PackageState,
    parts: readonly PackagePart[],
): PackageState {
    return {
        ...state,
        steps: state.steps.map((step) => ({
            ...step,
            dish:
                parts.find(({ item }) => item.id === step.item.id)?.dish ??
                step.dish,
        })),
    };
}

export function settlePackage(
    state: PackageState,
    off: readonly ChoiceOff[],
    avoidedIds: AvoidedIds,
): PackageState {
    return {
        ...state,
        steps: state.steps.map((step) => {
            const dish = withoutChoices(
                step.dish,
                off
                    .filter(({ dishId }) => dishId === step.dish.id)
                    .map(({ choiceId }) => choiceId),
            );
            return {
                ...step,
                dish,
                state: avoidAllergens(dish, step.state, avoidedIds),
            };
        }),
    };
}

export function withStepState(
    state: PackageState,
    index: number,
    changed: ChoiceState,
): PackageState {
    return {
        ...state,
        steps: state.steps.map((step, place) =>
            place === index ? { ...step, state: changed } : step,
        ),
    };
}

export function firstFaultyStep(
    state: PackageState,
    before: number,
    avoidedIds: AvoidedIds,
): FaultyStep | null {
    for (const [index, step] of state.steps.slice(0, before).entries()) {
        const checked = checkState(step.dish, step.state, avoidedIds);
        if (checked.wrongGroupId !== null) {
            return {
                groupId: checked.wrongGroupId,
                state: seeStep(
                    withStepState(state, index, checked.state),
                    index,
                ),
            };
        }
    }
    return null;
}

export function goToStep(
    state: PackageState,
    index: number,
    avoidedIds: AvoidedIds,
): FaultyStep | { readonly groupId: null; readonly state: PackageState } {
    return (
        firstFaultyStep(state, index, avoidedIds) ?? {
            groupId: null,
            state: seeStep(state, index),
        }
    );
}

export function losePackageChoice(
    state: PackageState,
    lost: ChoiceOff & { readonly groupId: Id },
    avoidedIds: AvoidedIds,
): PackageState {
    const steps = state.steps.map((step) => {
        const isChosen = chosenAnswers(step.dish, step.state).some(
            ({ choiceId }) => choiceId === lost.choiceId,
        );
        const dish = withoutChoices(step.dish, [lost.choiceId]);
        return step.dish.id === lost.dishId && isChosen
            ? {
                  ...step,
                  dish,
                  state: {
                      ...loseChoice(dish, step.state, lost, avoidedIds),
                      isLostSeen: false,
                  },
              }
            : step;
    });
    const first = steps.findIndex(
        ({ dish, state: choices }) => firstLostGroup(dish, choices) !== null,
    );
    return first === -1
        ? { ...state, steps }
        : seeStep({ ...state, steps }, first);
}

export function isStepDone(state: PackageState, index: number): boolean {
    const step = state.steps[index];
    return (
        step !== undefined &&
        index < state.reached &&
        index !== state.current &&
        firstLostGroup(step.dish, step.state) === null
    );
}

export function pricePerPackage(
    packageCents: Cents,
    steps: readonly PackageStep[],
): Cents {
    return priceOfPiece({
        choices: steps.flatMap(({ dish, item, state }) =>
            chosenAnswers(dish, state).map(({ priceCents }) => ({
                priceCents: priceCents * item.pieces,
            })),
        ),
        dishCents: packageCents,
    });
}

export function mostPackages(
    parts: readonly PackagePart[],
    { maxItems, maxPerDish, piecesPerDish }: RoomInOrder,
): number {
    const needed = new Map<Id, number>();
    for (const { item } of parts) {
        needed.set(item.dishId, (needed.get(item.dishId) ?? 0) + item.pieces);
    }
    const perPackage = parts.reduce((sum, { item }) => sum + item.pieces, 0);
    const inOrder = [...piecesPerDish].reduce(
        (sum, [, pieces]) => sum + pieces,
        0,
    );
    const rooms = [...needed].map(([dishId, pieces]) =>
        Math.floor((maxPerDish - (piecesPerDish.get(dishId) ?? 0)) / pieces),
    );
    return perPackage === 0
        ? 1
        : Math.max(
              1,
              Math.min(...rooms, Math.floor((maxItems - inOrder) / perPackage)),
          );
}

export function itemsToOrder(
    parts: readonly PackagePart[],
    { steps }: PackageState,
): PackageOrder['items'] {
    return parts.map(({ item }) => ({
        choices:
            steps.find((step) => step.item.id === item.id)?.state.answers ?? [],
        itemId: item.id,
    }));
}

export function seenPackage(
    offered: Omit<SeenPackage, 'dishes' | 'hasChoices' | 'isPriceOfNow'>,
    parts: readonly PackagePart[],
    { steps }: PackageState,
    isPriceOfNow: boolean,
): SeenPackage {
    const {
        address,
        googleId,
        googleName,
        id,
        localAddress,
        name,
        photo,
        savingCents,
    } = offered;
    return {
        address,
        dishes: parts.map(({ dish, item }) => {
            const step = steps.find((one) => one.item.id === item.id);
            return {
                ...seenDish(
                    dish,
                    step ? chosenAnswers(step.dish, step.state) : [],
                    isPriceOfNow,
                ),
                itemId: item.id,
                pieces: item.pieces,
            };
        }),
        googleId,
        googleName,
        hasChoices: parts.some(({ dish }) => mustChoose(dish)),
        id,
        isPriceOfNow,
        localAddress,
        name,
        photo,
        savingCents,
    };
}
