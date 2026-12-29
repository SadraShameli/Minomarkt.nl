'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';

import { askToReload, MessageType, showMessage } from '~/components/messages';
import {
    type AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { letGo } from '~/lib/leaving';

export function showFault(text: string): void {
    showMessage({ kind: MessageType.Error, text });
}

export type FollowRefusal = (problem: Refusal, moment?: AccountMoment) => void;

export function useRefusal(): FollowRefusal {
    const faults = useTranslations('faults');
    const t = useTranslations('problems.account');

    return (problem, moment) => {
        switch (problem.code) {
            case ProblemCode.NotAllowed: {
                letGo();
                window.location.reload();
                break;
            }
            case ProblemCode.ChangedMeanwhile: {
                askToReload(t('otherCustomer'));
                break;
            }
            default: {
                const text = moment && accountProblemText(t, problem, moment);
                showFault(text ?? faults('general'));
            }
        }
    };
}
