'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { useEffect, useRef, useState, useTransition } from 'react';

import { NativeForm } from '~/components/page/native-form';
import { wholeEmailWord } from '~/components/page/title-measure';
import { AccountMoment } from '~/components/problem-text/account';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button, buttonVariants } from '~/components/ui/button';
import { AccountPart, PartTitle } from '~/features/account/account-part';
import {
    followRefusal,
    showFault,
} from '~/features/account/details/follow-refusal';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { submitPrivacy } from './actions';
import { askedText } from './asked-text';
import { privacyWithoutScripts } from './without-scripts';

const ERASED =
    'Je adressen, favorieten, allergenen en Mino Punten zijn dan weg. Dit kun je niet ongedaan maken.';
const KEPT =
    'De bedragen en gerechten van je bestellingen bewaren we 7 jaar voor de belasting, zonder je naam en contactgegevens.';

export function OwnData() {
    const answerPlace = useRef<HTMLParagraphElement>(null);
    const [asked, setAsked] = useState<PrivacyAsked | null>(null);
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
        startAsking(async () => {
            const answer = await answerInTime(() => submitPrivacy({ kind }));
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
            <PartTitle>Je gegevens</PartTitle>
            <div aria-busy={isBusy} className="grid gap-space-20">
                <p>
                    Je kunt een kopie van je gegevens krijgen of je account
                    laten verwijderen. Je bevestigt het met een link in je{' '}
                    {wholeEmailWord('e-mail')}.
                </p>
                <div className="flex flex-wrap gap-space-12">
                    <NativeForm
                        action={privacyWithoutScripts.bind(
                            null,
                            PrivacyKind.Copy,
                        )}
                        onSend={() => ask(PrivacyKind.Copy)}
                    >
                        <Button
                            aria-disabled={isBusy}
                            type="submit"
                            variant="dark"
                        >
                            Vraag een kopie van je gegevens aan
                        </Button>
                    </NativeForm>
                    <details className="not-noscript:hidden">
                        <summary
                            className={cn(
                                buttonVariants({ variant: 'secondary' }),
                                'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
                            )}
                        >
                            Account verwijderen
                        </summary>
                        <NativeForm
                            action={privacyWithoutScripts.bind(
                                null,
                                PrivacyKind.Erase,
                            )}
                            className="mt-space-12 grid max-w-[34em] justify-items-start gap-space-12"
                            onSend={() => ask(PrivacyKind.Erase)}
                        >
                            <p>{ERASED}</p>
                            <p>{KEPT}</p>
                            <Button size="sm" type="submit" variant="dark">
                                Account verwijderen
                            </Button>
                        </NativeForm>
                    </details>
                    <Button
                        aria-disabled={isBusy}
                        className="noscript:hidden"
                        onClick={() => {
                            if (!isBusy) {
                                setIsQuestionOpen(true);
                            }
                        }}
                        variant="secondary"
                    >
                        Account verwijderen
                    </Button>
                </div>
                <p
                    className="font-bold empty:sr-only"
                    ref={answerPlace}
                    role="status"
                    tabIndex={-1}
                >
                    {asked && wholeEmailWord(askedText(asked))}
                </p>
            </div>
            <AlertDialog
                onOpenChange={(isOpen) => {
                    if (!isBusy) {
                        setIsQuestionOpen(isOpen);
                    }
                }}
                open={isQuestionOpen}
            >
                <AlertDialogContent
                    finalFocus={() =>
                        asked?.kind === PrivacyKind.Erase
                            ? answerPlace.current
                            : true
                    }
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Account verwijderen?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {ERASED}
                        </AlertDialogDescription>
                        <p>{KEPT}</p>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogAction
                            aria-disabled={isBusy}
                            onClick={() => ask(PrivacyKind.Erase)}
                            variant="dark"
                        >
                            {isBusy ? 'Even geduld' : 'Account verwijderen'}
                        </AlertDialogAction>
                        <AlertDialogCancel>Annuleren</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AccountPart>
    );
}
