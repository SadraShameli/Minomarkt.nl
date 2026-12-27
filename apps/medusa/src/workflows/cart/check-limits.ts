import { ProblemCode } from '@minomarkt/shared/problems';
import type { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

const GRAMS_PER_KILO = 1000;

export type OrderLimits = Pick<
    OrderingSettings,
    'maxItems' | 'maxPerDish' | 'maxWeightKg'
>;

export interface LimitedLine {
    readonly dishId: string;
    readonly name: string;
    readonly onePerOrder: boolean;
    readonly pieces: number;
    readonly weightGrams: number | null;
}

function sumOf(
    lines: readonly LimitedLine[],
    count: (line: LimitedLine) => number,
): number {
    return lines.reduce((sum, line) => sum + count(line), 0);
}

export function checkLimits(
    lines: readonly LimitedLine[],
    { maxItems, maxPerDish, maxWeightKg }: OrderLimits,
): ShopProblem[] {
    const problems: ShopProblem[] = [];
    if (sumOf(lines, ({ pieces }) => pieces) > maxItems) {
        problems.push({
            code: ProblemCode.TooManyItems,
            values: { maximum: maxItems },
        });
    }
    const grams = sumOf(
        lines,
        ({ pieces, weightGrams }) => (weightGrams ?? 0) * pieces,
    );
    if (grams > maxWeightKg * GRAMS_PER_KILO) {
        problems.push({
            code: ProblemCode.TooHeavy,
            values: { maximumKg: maxWeightKg },
        });
    }
    for (const [dishId, ofDish] of Map.groupBy(lines, (line) => line.dishId)) {
        const [first] = ofDish;
        const maximum = first?.onePerOrder ? 1 : maxPerDish;
        if (first && sumOf(ofDish, ({ pieces }) => pieces) > maximum) {
            problems.push({
                code: ProblemCode.TooManyOfDish,
                values: { dish: { id: dishId, name: first.name }, maximum },
            });
        }
    }
    return problems;
}
