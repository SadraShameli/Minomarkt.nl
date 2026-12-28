'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';

export function useAllergenFault(): (problem: Refusal) => string {
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const t = useTranslations('account.allergens');

    return ({ code }) => {
        switch (code) {
            case ProblemCode.ChangedMeanwhile: {
                return problems('otherCustomer');
            }
            case ProblemCode.NotAllowed: {
                return t('signedOut');
            }
            default: {
                return faults('general');
            }
        }
    };
}
