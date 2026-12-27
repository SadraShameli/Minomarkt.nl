'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';

export function useAllergenFault(): (problem: Refusal) => string {
    const faults = useTranslations('faults');
    const t = useTranslations('account.allergens');

    return ({ code }) =>
        code === ProblemCode.NotAllowed ? t('signedOut') : faults('general');
}
