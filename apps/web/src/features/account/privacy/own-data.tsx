'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useTransition } from 'react';

import { LateConfirmDialog } from '~/components/late-confirm-dialog';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import type { AccountTexts } from '~/features/account/account-texts';
import { showFault, useRefusal } from '~/features/account/details/use-refusal';
import { submitPrivacy } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';
import { isFocusElsewhere } from '~/lib/focus-elsewhere';

function askedText(
    t: AccountTexts,
    { kind, waitsForOrders }: PrivacyAsked,
): string {
    if (kind === PrivacyKind.Copy) {
        return t('ownData.copyAsked');
    }
    return waitsForOrders
        ? `${t('ownData.eraseAsked')} ${t('ownData.waitsForOrder')}`
        : t('ownData.eraseAsked');
}

export function OwnData({ customerId }: { readonly customerId: Id }) {
    const t = useTranslations('account');
    const followRefusal = useRefusal();
    const answerPlace = useRef<HTMLParagraphElement>(null);
    const [asked, setAsked] = useState<PrivacyAsked | null>(null);
    const [isCopying, setIsCopying] = useState(false);
    const [isQuestionOpen, setIsQuestionOpen] = useState(false);
    const [isBusy, startAsking] = useTransition();

    useEffect(() => {
        if (asked) {
            answerPlace.current?.focus({ preventScroll: true });
        }
    }, [asked]);

    function ask(kind: PrivacyKind): void {
        if (isBusy) {
            return;
        }
        setIsCopying(kind === PrivacyKind.Copy);
        startAsking(async () => {
            const answer = await answerInTime(() =>
                submitPrivacy({ kind }, customerId),
            );
            setIsQuestionOpen(false);
            if (typeof answer === 'string') {
                showFault(answer);
            } else if (isProblem(answer)) {
                followRefusal(answer, AccountMoment.Privacy);
            } else {
                setAsked(answer);
            }
        });
    }

    return (
        <AccountPart>
            <PartTitle>{t('ownData.title')}</PartTitle>
            <div aria-busy={isBusy} className="grid gap-space-16-20">
                <p>{wholeEmailWord(t('ownData.text'))}</p>
                <div className="flex flex-wrap gap-space-11-12">
                    <Button
                        aria-busy={isBusy && isCopying}
                        aria-disabled={isBusy}
                        className="h-auto min-h-size-52-60 max-w-full shrink py-1.5 leading-[1.15] whitespace-normal"
                        onClick={() => ask(PrivacyKind.Copy)}
                        variant="dark"
                    >
                        {t('ownData.copy')}
                    </Button>
                    <Button
                        aria-busy={false}
                        aria-disabled={isBusy}
                        onClick={() => {
                            if (!isBusy) {
                                setIsQuestionOpen(true);
                            }
                        }}
                        variant="secondary"
                    >
                        {t('ownData.erase')}
                    </Button>
                </div>
                <p
                    className="font-bold empty:sr-only"
                    ref={answerPlace}
                    role="status"
                    tabIndex={-1}
                >
                    {asked && wholeEmailWord(askedText(t, asked))}
                </p>
            </div>
            <LateConfirmDialog
                cancelLabel={t('ownData.cancel')}
                confirmLabel={t('ownData.erase')}
                confirmVariant="dark"
                description={t('ownData.erased')}
                finalFocus={() =>
                    !isFocusElsewhere() &&
                    (asked?.kind === PrivacyKind.Erase
                        ? answerPlace.current
                        : true)
                }
                isBusy={isBusy}
                onClose={() => setIsQuestionOpen(false)}
                onConfirm={() => ask(PrivacyKind.Erase)}
                open={isQuestionOpen}
                title={t('ownData.eraseQuestion')}
            >
                <p className="mt-[calc(var(--spacing-space-12-14)-var(--spacing-space-20-24))]">
                    {t('ownData.kept')}
                </p>
            </LateConfirmDialog>
        </AccountPart>
    );
}
