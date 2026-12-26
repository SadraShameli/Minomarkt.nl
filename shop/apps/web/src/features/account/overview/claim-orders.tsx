'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { LinkKind } from '@minomarkt/shared/values/people';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';

import { showMessage } from '~/components/messages';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { wholeEmailWord } from '~/components/page/title-measure';
import { accountProblemText } from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import {
    Item,
    ItemActions,
    ItemContent,
} from '~/components/ui/item';
import { answerInTime } from '~/lib/answer-in-time';

import { submitClaim } from './actions';
import { claimedText } from './claim-text';

const FOUND =
    'We vonden eerdere bestellingen met jouw e-mailadres die nog niet aan je account zijn gekoppeld.';
const NOT_CONFIRMED =
    'Bevestig je e-mailadres om eerdere bestellingen toe te voegen.';
const LINK_SENT =
    'Je ontvangt binnen een minuut een e-mail met een link. Klik daarop om verder te gaan.';

interface ClaimOrdersProps {
    readonly focusAfter: string;
    readonly isConfirmed: boolean;
}

export function ClaimOrders({ focusAfter, isConfirmed }: ClaimOrdersProps) {
    const router = useRouter();
    const key = useRef<string | null>(null);
    const [isLinkSent, setIsLinkSent] = useState(false);
    const [isBusy, startClaim] = useTransition();
    const question = isConfirmed ? FOUND : NOT_CONFIRMED;

    const claim = async (): Promise<void> => {
        key.current ??= crypto.randomUUID();
        const attempt = { key: key.current };
        const answer = await answerInTime(() => submitClaim(attempt));
        if (typeof answer === 'string') {
            showMessage({ kind: 'error', text: answer });
            return;
        }
        if (isProblem(answer)) {
            if (answer.code !== ProblemCode.Busy) {
                key.current = null;
            }
            showMessage({
                kind: 'error',
                text:
                    accountProblemText(answer, LinkKind.ClaimOrders) ??
                    GENERAL_FAULT,
            });
            return;
        }
        key.current = null;
        if (answer.linkSent) {
            setIsLinkSent(true);
            return;
        }
        showMessage({ kind: 'success', text: claimedText(answer) });
        document.getElementById(focusAfter)?.focus({ preventScroll: true });
        router.refresh();
    };

    return (
        <Enter
            className="mb-4 flex-col flex-nowrap items-stretch gap-3.5 rounded-[24px] p-5 desktop:mb-8 desktop:flex-row desktop:items-center desktop:justify-between desktop:gap-8 desktop:rounded-[32px] desktop:pl-8"
            effect={EntranceEffect.Card}
            render={<Item variant="white" />}
        >
            <ItemContent className="text-pretty desktop:text-[19px]">
                <p role="status">
                    {wholeEmailWord(isLinkSent ? LINK_SENT : question)}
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
                        {isConfirmed
                            ? 'Voeg toe aan mijn account'
                            : 'Stuur de link'}
                    </Button>
                </ItemActions>
            )}
        </Enter>
    );
}
