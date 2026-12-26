import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { Package } from '@minomarkt/shared/shapes/catalogue';

import { checkLimits, type OrderLimits } from '../cart/check-limits.ts';
import {
    answersFrom,
    checkLines,
    type LinesCheck,
    type SaleNow,
    type WantedLine,
} from '../cart/check-line.ts';
import type { PackageCopy } from '../cart/package-lines.ts';
import type { CartRow } from '../cart/read-cart.ts';

const MOST_PIECES = 99;

const NO_LIMITS: OrderLimits = {
    maxItems: Number.POSITIVE_INFINITY,
    maxPerDish: Number.POSITIVE_INFINITY,
    maxWeightKg: Number.POSITIVE_INFINITY,
};

export interface SaleFacts {
    readonly allergenIdsToAvoid: readonly string[];
    readonly limits: OrderLimits;
    readonly packages: readonly Package[];
    readonly sale: SaleNow;
}

function wantedOf({
    choices,
    dishId,
    package: copy,
    pieces,
}: CartRow): WantedLine {
    return { choices: answersFrom(choices), dishId, package: copy, pieces };
}

function checkNextTo(
    others: readonly CartRow[],
    wanted: readonly WantedLine[],
    facts: Pick<SaleFacts, 'allergenIdsToAvoid' | 'limits' | 'sale'>,
): LinesCheck {
    return checkLines({
        ...facts,
        cart: { lines: others },
        leavingIds: [],
        wanted,
    });
}

function withSavedName(problem: ShopProblem, row: CartRow): ShopProblem {
    if (problem.code === ProblemCode.DishGone) {
        const dish = { id: row.dishId, name: row.name };
        return { ...problem, values: { dish } };
    }
    if (problem.code !== ProblemCode.ChoiceOff) {
        return problem;
    }
    const { choice } = problem.values;
    const saved = row.choices.find(({ choiceId }) => choiceId === choice.id);
    return {
        ...problem,
        values: {
            ...problem.values,
            choice: { id: choice.id, name: choice.name || saved?.label || '' },
        },
    };
}

export function problemsOfRow(
    row: CartRow,
    rows: readonly CartRow[],
    { allergenIdsToAvoid, sale }: SaleFacts,
): ShopProblem[] {
    const others = rows.filter(({ id }) => id !== row.id);
    const problems = new Map<ProblemCode, ShopProblem>();
    for (const avoided of [[], allergenIdsToAvoid]) {
        const checked = checkNextTo(others, [wantedOf(row)], {
            allergenIdsToAvoid: avoided,
            limits: NO_LIMITS,
            sale,
        });
        if (
            'problem' in checked &&
            checked.problem.code !== ProblemCode.PreorderOtherDay
        ) {
            const { problem } = checked;
            problems.set(problem.code, withSavedName(problem, row));
        }
    }
    return [...problems.values()];
}

export function problemsOfPackage(
    [first]: readonly PackageCopy[],
    { packages }: SaleFacts,
): ShopProblem[] {
    const ordered = first?.lines[0]?.package;
    const offered = packages.find(({ id }) => id === ordered?.packageId);
    if (ordered === undefined || offered === undefined) {
        return [{ code: ProblemCode.PackageGone, values: {} }];
    }
    const contentsOf = (
        items: readonly { dishId: string; pieces: number }[],
    ): string =>
        items
            .map(({ dishId, pieces }) => `${dishId}:${pieces}`)
            .toSorted()
            .join();
    return contentsOf(offered.items) === contentsOf(ordered.items)
        ? []
        : [
              {
                  code: ProblemCode.PackageIncomplete,
                  values: { package: { id: offered.id, name: offered.name } },
              },
          ];
}

export function limitProblems(
    rows: readonly CartRow[],
    { limits, sale }: SaleFacts,
): ShopProblem[] {
    return checkLimits(
        rows.map(({ dishId, name, pieces }) => {
            const dish = sale.dishes.get(dishId)?.dish;
            return {
                dishId,
                name,
                onePerOrder: dish?.onePerOrder ?? false,
                pieces,
                weightGrams: dish?.weightGrams ?? null,
            };
        }),
        limits,
    );
}

export function mostPieces(
    unit: readonly CartRow[],
    now: number,
    others: readonly CartRow[],
    facts: SaleFacts,
): number {
    const fits = (count: number): boolean =>
        !(
            'problem' in
            checkNextTo(
                others,
                unit.map((row) => ({
                    ...wantedOf(row),
                    pieces: row.pieces * count,
                })),
                facts,
            )
        );
    let fitting = 0;
    let tooMany = MOST_PIECES + 1;
    while (tooMany - fitting > 1) {
        const middle = Math.floor((fitting + tooMany) / 2);
        if (fits(middle)) {
            fitting = middle;
        } else {
            tooMany = middle;
        }
    }
    return fitting === 0 ? now : fitting;
}
