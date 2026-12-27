import { InlineTip } from '@medusajs/ui';
import {
    isSaleProblem,
    saleProblemText,
} from '@minomarkt/emails/lib/sale-problems';
import { amountText } from '@minomarkt/shared/amounts';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { useTranslation } from 'react-i18next';

import { type OrderRefusal, refusalOf } from '~/admin/lib/orders/api';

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

export interface Refused {
    readonly isUnanswered?: boolean;
    readonly problem: ShopProblem | null;
}

export function Problem({ refused }: { readonly refused: Refused | null }) {
    const { t } = useTranslation('orders');
    return refused === null ? null : (
        <InlineTip label={t('entry.why')} role="alert" variant="warning">
            {refused.isUnanswered
                ? t('entry.unanswered')
                : orderProblemText(refused.problem, t)}
        </InlineTip>
    );
}

export function Refusal({
    refusal,
}: {
    readonly refusal: OrderRefusal | null;
}) {
    const { t } = useTranslation('orders');
    return refusal === null ? null : (
        <InlineTip label={t('refund.warning')} role="alert" variant="warning">
            {t(refusal.key, refusal.values)}
        </InlineTip>
    );
}
