'use client';

import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { AccountPlace, GooglePurpose } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { GoogleColors } from '~/components/icons/google-colors';
import { MessageType, showMessage } from '~/components/messages';
import { AccountMoment } from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import { useGoogle } from '~/features/account/google/use-google';
import { submitGoogleEnd } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { useRouter } from '~/lib/i18n/navigation';
import { askBeforeAction } from '~/lib/leaving';

import { showFault, useRefusal } from './use-refusal';

export function GoogleConnection({
    customerId,
    googleConnected: isConnected,
}: Pick<Account, 'customerId' | 'googleConnected'>) {
    const t = useTranslations('account.details.google');
    const followRefusal = useRefusal();
    const goToGoogle = useGoogle(customerId);
    const router = useRouter();
    const [isBusy, startWork] = useTransition();

    function connect(): Promise<void> {
        return goToGoogle({
            purpose: GooglePurpose.Connect,
            returnTo: AccountPlace.Details,
        });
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
                text: t('disconnected'),
            });
            router.refresh();
        }
    }

    return (
        <AccountPart>
            <PartTitle>{t('title')}</PartTitle>
            <div className="flex items-center gap-3 desktop:gap-5">
                <GoogleColors className="size-7 flex-none desktop:size-9" />
                <div>
                    <h3 className="text-[18px] leading-[1.2] font-extrabold desktop:text-[22px]">
                        Google
                    </h3>
                    <p className="text-[15px] leading-[1.3] desktop:text-[18px] desktop:leading-[1.45]">
                        {isConnected ? t('isConnected') : t('isNotConnected')}
                    </p>
                </div>
                <Button
                    aria-disabled={isBusy}
                    aria-label={
                        isConnected ? t('disconnectLabel') : t('connectLabel')
                    }
                    className="ms-auto max-desktop:px-4 max-desktop:text-[15px]"
                    onClick={() => {
                        if (isBusy) {
                            return;
                        }
                        if (isConnected) {
                            startWork(disconnect);
                        } else {
                            askBeforeAction(() => startWork(connect));
                        }
                    }}
                    size="sm"
                    variant="secondary"
                >
                    {isConnected ? t('disconnect') : t('connect')}
                </Button>
            </div>
        </AccountPart>
    );
}
