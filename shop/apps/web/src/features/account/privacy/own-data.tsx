'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { useRef, useState, useTransition } from 'react';

import { showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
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
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardTitle } from '~/components/ui/card';
import { answerInTime } from '~/lib/answer-in-time';

import { submitPrivacy } from './actions';

const COPY_ASKED =
    'Je ontvangt een e-mail met een link. Klik daarop om je kopie aan te vragen.';
const ERASE_ASKED =
    'Je ontvangt een e-mail met een link. Pas als je daarop klikt, verwijderen we je account.';
const WAITS_FOR_ORDER =
    'Er loopt nog een bestelling. We verwijderen je account zodra die klaar is.';

function askedText({ kind, waitsForOrders }: PrivacyAsked): string {
    if (kind === PrivacyKind.Copy) {
        return COPY_ASKED;
    }
    return waitsForOrders ? `${ERASE_ASKED} ${WAITS_FOR_ORDER}` : ERASE_ASKED;
}

export function OwnData() {
    const answerPlace = useRef<HTMLParagraphElement>(null);
    const [asked, setAsked] = useState<PrivacyAsked | null>(null);
    const [isQuestionOpen, setIsQuestionOpen] = useState(false);
    const [isBusy, startAsking] = useTransition();

    function ask(kind: PrivacyKind): void {
        if (isBusy) {
            return;
        }
        startAsking(async () => {
            const answer = await answerInTime(() => submitPrivacy({ kind }));
            setIsQuestionOpen(false);
            if (typeof answer === 'string') {
                showMessage({ kind: 'error', text: answer });
            } else if (isProblem(answer)) {
                showMessage({
                    kind: 'error',
                    text:
                        accountProblemText(answer, AccountMoment.Privacy) ??
                        GENERAL_FAULT,
                });
            } else {
                setAsked(answer);
                answerPlace.current?.focus({ preventScroll: true });
            }
        });
    }

    return (
        <Card aria-busy={isBusy}>
            <CardTitle>
                <h2>Je gegevens</h2>
            </CardTitle>
            <CardContent className="grid gap-space-20">
                <p>
                    Je kunt een kopie van je gegevens krijgen of je account
                    laten verwijderen. Je bevestigt het met een link in je{' '}
                    {wholeEmailWord('e-mail')}.
                </p>
                <div className="flex flex-wrap gap-space-12">
                    <Button
                        aria-disabled={isBusy}
                        onClick={() => ask(PrivacyKind.Copy)}
                        variant="dark"
                    >
                        Vraag een kopie van je gegevens aan
                    </Button>
                    <Button
                        aria-disabled={isBusy}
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
                    className="font-bold empty:hidden"
                    ref={answerPlace}
                    role="status"
                    tabIndex={-1}
                >
                    {asked && wholeEmailWord(askedText(asked))}
                </p>
            </CardContent>
            <AlertDialog
                onOpenChange={(isOpen) => {
                    if (!isBusy) {
                        setIsQuestionOpen(isOpen);
                    }
                }}
                open={isQuestionOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Account verwijderen?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Je adressen, favorieten, allergenen en Mino Punten
                            zijn dan weg. Dit kun je niet ongedaan maken.
                        </AlertDialogDescription>
                        <p>
                            De bedragen en gerechten van je bestellingen
                            bewaren we 7 jaar voor de belasting, zonder je naam
                            en contactgegevens.
                        </p>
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
        </Card>
    );
}
