import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';
import { GENERAL_FAULT } from '~/components/problem-text/general';

export function addedText(name: string, pieces: number): string {
    const ordered = pieces > 1 ? `${pieces}× ${name}` : name;
    return `${ordered} toegevoegd aan winkelmandje`;
}

export function refusalText(problem: ShopProblem): string {
    if (problem.code === ProblemCode.Busy) {
        return GENERAL_FAULT;
    }
    return (
        cartProblemText(problem) ??
        checkoutProblemTexts(problem)?.[0]?.text ??
        GENERAL_FAULT
    );
}

export function closedText({
    lines,
    packages,
    problems,
}: Pick<CartView, 'lines' | 'packages' | 'problems'>): string | null {
    const closing = [
        ...problems,
        ...lines.flatMap((line) => line.problems),
        ...packages.flatMap((copy) => [
            ...copy.problems,
            ...copy.lines.flatMap((line) => line.problems),
        ]),
    ].find(({ code }) => code !== ProblemCode.HasYourAllergen);
    return closing === undefined ? null : refusalText(closing);
}
