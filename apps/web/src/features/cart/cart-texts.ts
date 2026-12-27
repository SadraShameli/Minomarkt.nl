import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import { cartProblemText } from '~/components/problem-text/cart';
import { checkoutProblemTexts } from '~/components/problem-text/checkout';
import type { ShopWords } from '~/components/problem-text/shop-words';
import type { Translator } from '~/lib/i18n/translator';

export function addedText(
    name: string,
    pieces: number,
    t: Translator<'common'>,
): string {
    return pieces > 1
        ? t('cart.addedPieces', { name, pieces })
        : t('cart.added', { name });
}

export function refusalText(problem: ShopProblem, words: ShopWords): string {
    const general = words.faults('general');
    if (problem.code === ProblemCode.Busy) {
        return general;
    }
    return (
        cartProblemText(problem, words) ??
        checkoutProblemTexts(problem, words)?.[0]?.text ??
        general
    );
}

export function closedText(
    {
        lines,
        packages,
        problems,
    }: Pick<CartView, 'lines' | 'packages' | 'problems'>,
    words: ShopWords,
): string | null {
    const closing = [
        ...problems,
        ...lines.flatMap((line) => line.problems),
        ...packages.flatMap((copy) => [
            ...copy.problems,
            ...copy.lines.flatMap((line) => line.problems),
        ]),
    ].find(({ code }) => code !== ProblemCode.HasYourAllergen);
    return closing === undefined ? null : refusalText(closing, words);
}
