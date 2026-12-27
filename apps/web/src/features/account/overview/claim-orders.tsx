'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';

import { showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { Item, ItemActions, ItemContent } from '~/components/ui/item';
import { showFault, useRefusal } from '~/features/account/details/use-refusal';
import { submitClaim } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';

import { claimedText } from './claim-text';

interface ClaimOrdersProps {
    readonly customerId: Id;
    readonly focusAfter: string;
    readonly isConfirmed: boolean;
}

export function ClaimOrders({
    customerId,
    focusAfter,
    isConfirmed,
}: ClaimOrdersProps) {
    const t = useTranslations('account');
    const followRefusal = useRefusal();
    const router = useRouter();
    const key = useRef<string | null>(null);
    const [isLinkSent, setIsLinkSent] = useState(false);
    const [isBusy, startClaim] = useTransition();
    const question = isConfirmed ? t('claim.found') : t('claim.notConfirmed');

    const claim = async (): Promise<void> => {
        key.current ??= crypto.randomUUID();
        const attempt = { key: key.current };
        const answer = await answerInTime(() =>
            submitClaim(attempt, customerId),
        );
        if (typeof answer === 'string') {
            showFault(answer);
            return;
        }
        if (isProblem(answer)) {
            if (answer.code !== ProblemCode.Busy) {
                key.current = null;
            }
            followRefusal(answer, AccountMoment.ClaimOrders);
            return;
        }
        key.current = null;
        if (answer.linkSent) {
            setIsLinkSent(true);
            return;
        }
        showMessage({ kind: 'success', text: claimedText(t, answer) });
        document.getElementById(focusAfter)?.focus({ preventScroll: true });
        router.refresh();
    };

    return (
        <Enter
            className="mb-4 flex-col flex-nowrap items-stretch gap-3.5 rounded-[24px] p-5 desktop:mb-8 desktop:flex-row desktop:items-center desktop:justify-between desktop:gap-8 desktop:rounded-[32px] desktop:ps-8"
            effect={EntranceEffect.Card}
            render={<Item variant="white" />}
        >
            <ItemContent className="text-pretty desktop:text-[19px]">
                <p role="status">
                    {wholeEmailWord(
                        isLinkSent ? t('claim.linkSent') : question,
                    )}
                </p>
            </ItemContent>
            {!isLinkSent && (
                <ItemActions>
                    <Button
                        aria-disabled={isBusy}
                        className="max-desktop:w-full"
                        onClick={() => {
                            if (!isBusy) {
                                startClaim(claim);
                            }
                        }}
                        variant="dark"
                    >
                        {isConfirmed ? t('claim.add') : t('claim.sendLink')}
                    </Button>
                </ItemActions>
            )}
        </Enter>
    );
}
