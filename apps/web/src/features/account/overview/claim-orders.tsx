'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { ActionInput, Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { Item, ItemActions, ItemContent } from '~/components/ui/item';
import { submitClaim } from '~/features/account/server/actions';
import { useOwnChange } from '~/features/account/use-own-change';
import { queryKeys } from '~/lib/query/query-keys';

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
    const key = useRef<string | null>(null);
    const [isLinkSent, setIsLinkSent] = useState(false);
    const question = isConfirmed ? t('claim.found') : t('claim.notConfirmed');

    const { change, isBusy } = useOwnChange({
        ask: (attempt: ActionInput) => submitClaim(attempt, customerId),
        moment: AccountMoment.ClaimOrders,
        name: 'claim',
        onAnswer: () => {
            key.current = null;
        },
        onDone: (answer) => {
            if (answer.linkSent) {
                setIsLinkSent(true);
                return;
            }
            showMessage({ kind: 'success', text: claimedText(t, answer) });
            document.getElementById(focusAfter)?.focus({ preventScroll: true });
        },
        onRefused: ({ code }) => {
            if (code !== ProblemCode.Busy) {
                key.current = null;
            }
            return false;
        },
        owner: customerId,
        touches: [
            queryKeys.account(customerId),
            queryKeys.accountOverviews(customerId),
            queryKeys.orders(customerId),
            queryKeys.allPoints(customerId),
        ],
    });

    function claim(): void {
        key.current ??= crypto.randomUUID();
        change({ key: key.current });
    }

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
                        onClick={claim}
                        variant="dark"
                    >
                        {isConfirmed ? t('claim.add') : t('claim.sendLink')}
                    </Button>
                </ItemActions>
            )}
        </Enter>
    );
}
