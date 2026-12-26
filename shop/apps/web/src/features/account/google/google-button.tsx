'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { GoogleStartInput } from '@minomarkt/shared/shapes/sign-in';
import { type ComponentProps, useTransition } from 'react';

import { GoogleColors } from '~/components/icons';
import { showMessage } from '~/components/messages';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { submitGoogleStart } from './actions';

type GoogleStartButtonProps = GoogleStartInput &
    Pick<
        ComponentProps<typeof Button>,
        'aria-label' | 'children' | 'className' | 'size'
    >;

export function GoogleStartButton({
    purpose,
    returnTo,
    ...button
}: GoogleStartButtonProps) {
    const [isBusy, startGoing] = useTransition();

    const go = (): void => {
        startGoing(async () => {
            const answer = await answerInTime(() =>
                submitGoogleStart({ purpose, returnTo }),
            );
            if (typeof answer === 'string') {
                showMessage({ kind: 'error', text: answer });
            } else if (isProblem(answer)) {
                showMessage({
                    kind: 'error',
                    text:
                        accountProblemText(answer, AccountMoment.Google) ??
                        GENERAL_FAULT,
                });
            } else {
                window.location.assign(answer.address);
            }
        });
    };

    return (
        <Button
            aria-disabled={isBusy}
            onClick={() => {
                if (!isBusy) {
                    go();
                }
            }}
            variant="secondary"
            {...button}
        />
    );
}

export function GoogleButton(start: GoogleStartInput) {
    return (
        <GoogleStartButton {...start} className="w-full noscript:hidden">
            <GoogleColors className="size-size-24" />
            Doorgaan met Google
        </GoogleStartButton>
    );
}
