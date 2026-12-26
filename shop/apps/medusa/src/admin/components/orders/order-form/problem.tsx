import { InlineTip } from '@medusajs/ui';
import { problemText } from '@minomarkt/emails/chat/problems';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { useTranslation } from 'react-i18next';

export interface Refused {
    readonly problem: ShopProblem | null;
}

function needsEmail(problem: ShopProblem): boolean {
    return (
        problem.code === ProblemCode.DetailsMissing &&
        problem.values.fields.some(({ field }) => field === 'email')
    );
}

export function Problem({ refused }: { readonly refused: Refused | null }) {
    const { t } = useTranslation('orders');
    return refused === null ? null : (
        <InlineTip label={t('entry.why')} role="alert" variant="warning">
            {refused.problem === null
                ? t('problems.no_answer')
                : needsEmail(refused.problem)
                  ? t('entry.needsEmail')
                  : problemText(refused.problem)}
        </InlineTip>
    );
}
