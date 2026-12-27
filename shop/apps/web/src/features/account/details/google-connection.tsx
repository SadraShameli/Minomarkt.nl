'use client';

import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace, GooglePurpose } from '@minomarkt/shared/shapes/sign-in';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { GoogleColors } from '~/components/icons/brands';
import { MessageType, showMessage } from '~/components/messages';
import { NativeForm } from '~/components/page/native-form';
import { AccountMoment } from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { AccountPart, PartTitle } from '~/features/account/account-part';
import { submitGoogleStart } from '~/features/account/google/actions';
import { submitGoogleEnd } from './actions';
import { followRefusal, showFault } from './follow-refusal';
import { GOOGLE_DISCONNECTED } from './saved-text';
import { googleEndWithoutScripts } from './without-scripts';

export function GoogleConnection({
    customerId,
    googleConnected: isConnected,
}: Pick<Account, 'customerId' | 'googleConnected'>) {
    const router = useRouter();
    const [isBusy, startWork] = useTransition();

    async function connect(): Promise<void> {
        const answer = await answerInTime(() =>
            submitGoogleStart({
                purpose: GooglePurpose.Connect,
                returnTo: AccountPlace.Details,
            }),
        );
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            followRefusal(answer, AccountMoment.Google);
        } else {
            window.location.assign(answer.address);
        }
    }

    async function disconnect(): Promise<void> {
        const answer = await answerInTime(() => submitGoogleEnd(customerId));
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            followRefusal(answer, AccountMoment.Google);
        } else {
            showMessage({
                kind: MessageType.Success,
                text: GOOGLE_DISCONNECTED,
            });
            router.refresh();
        }
    }

    return (
        <AccountPart>
            <PartTitle>Inloggen met Google</PartTitle>
            <div className="flex items-center gap-3 desktop:gap-5">
                <GoogleColors className="size-7 flex-none desktop:size-9" />
                <div>
                    <h3 className="text-[18px] leading-[1.2] font-extrabold desktop:text-[22px]">
                        Google
                    </h3>
                    <p className="text-[15px] leading-[1.3] desktop:text-[18px] desktop:leading-[1.45]">
                        {isConnected
                            ? 'Gekoppeld aan je account.'
                            : 'Nog niet gekoppeld aan je account.'}
                    </p>
                </div>
                <NativeForm
                    action={googleEndWithoutScripts.bind(null, customerId)}
                    onSend={() => {
                        if (!isBusy) {
                            startWork(isConnected ? disconnect : connect);
                        }
                    }}
                >
                    <Button
                        aria-disabled={isBusy}
                        aria-label={
                            isConnected
                                ? 'Google-account ontkoppelen'
                                : 'Google-account koppelen'
                        }
                        className={cn(
                            'ml-auto max-desktop:px-4 max-desktop:text-[15px]',
                            !isConnected && 'noscript:hidden',
                        )}
                        size="sm"
                        type="submit"
                        variant="secondary"
                    >
                        {isConnected ? 'Ontkoppelen' : 'Koppelen'}
                    </Button>
                </NativeForm>
            </div>
        </AccountPart>
    );
}
