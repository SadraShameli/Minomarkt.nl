import { amountText } from '@minomarkt/emails/lib/dutch';
import {
    isSaleProblem,
    saleProblemText,
} from '@minomarkt/emails/lib/sale-problems';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { useTranslation } from 'react-i18next';

import { refusalOf } from '../../lib/orders/api.ts';

type Translate = ReturnType<typeof useTranslation<'orders'>>['t'];

function needsEmail(problem: ShopProblem): boolean {
    return (
        problem.code === ProblemCode.DetailsMissing &&
        problem.values.fields.some(({ field }) => field === 'email')
    );
}

export function orderProblemText(
    problem: ShopProblem | null,
    t: Translate,
): string {
    if (problem === null) {
        return t('problems.no_answer');
    }
    if (needsEmail(problem)) {
        return t('entry.needsEmail');
    }
    if (problem.code === ProblemCode.TotalChanged) {
        const { newCents, oldCents } = problem.values;
        return t('problems.total_changed', {
            after: amountText(newCents),
            before: amountText(oldCents),
        });
    }
    if (isSaleProblem(problem)) {
        return saleProblemText(problem);
    }
    const { key, values } = refusalOf(problem);
    return t(key, values);
}
