'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { useEffect, useRef, useState, useTransition } from 'react';

import { showMessage } from '~/components/messages';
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
    AlertDialogTrigger,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { ANOTHER_CUSTOMER_TEXT, isAnotherCustomer } from '../form-answer';
import { AccountPart, PART_TITLE } from '../frame/account-part';
import { accountAddress, AccountSection } from '../frame/sections';
import { submitPrivacy } from './actions';

const MAIL_SENT =
    'Kijk in je e-mail. Daar staat een link om je aanvraag te bevestigen.';
const WAITS =
    'Er loopt nog een bestelling. We verwijderen je account zodra die klaar is.';

function AskedText({ kind, waitsForOrders }: PrivacyAsked) {
    const place = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <p
            className="font-bold text-pretty outline-none"
            ref={place}
            role="status"
            tabIndex={-1}
        >
            {MAIL_SENT}
            {kind === PrivacyKind.Erase && waitsForOrders && ` ${WAITS}`}
        </p>
    );
}

export function OwnData({ customerId }: { readonly customerId: Id }) {
    const [asked, setAsked] = useState<readonly PrivacyAsked[]>([]);
    const [isAsking, setIsAsking] = useState(false);
    const [isBusy, startAsking] = useTransition();
    const copy = asked.find(({ kind }) => kind === PrivacyKind.Copy);
    const erase = asked.find(({ kind }) => kind === PrivacyKind.Erase);

    const ask = (kind: PrivacyKind): void => {
        if (isBusy) {
            return;
        }
        startAsking(async () => {
            const answer = await answerInTime(() =>
                submitPrivacy({ customerId, kind }),
            );
            setIsAsking(false);
            if (typeof answer === 'string') {
                showMessage({ kind: 'error', text: answer });
            } else if (isAnotherCustomer(answer)) {
                showMessage({ kind: 'error', text: ANOTHER_CUSTOMER_TEXT });
            } else if (!isProblem(answer)) {
                setAsked((before) => [...before, answer]);
            } else if (answer.code === ProblemCode.NotAllowed) {
                window.location.assign(accountAddress(AccountSection.Details));
            } else {
                showMessage({
                    kind: 'error',
                    text:
                        accountProblemText(answer, AccountMoment.Privacy) ??
                        GENERAL_FAULT,
                });
            }
        });
    };

    return (
        <AccountPart
            heading={<h2 className={PART_TITLE}>Je gegevens</h2>}
            text="Vraag op wat we van je bewaren, of verwijder je account. Je bevestigt dit eerst via een link in je e-mail."
        >
            <div className="grid justify-items-start gap-space-20">
                {copy ? (
                    <AskedText {...copy} />
                ) : (
                    <Button
                        aria-disabled={isBusy}
                        className="max-desktop:h-auto max-desktop:min-h-size-60 max-desktop:w-full max-desktop:whitespace-normal"
                        onClick={() => ask(PrivacyKind.Copy)}
                        variant="secondary"
                    >
                        Vraag een kopie van je gegevens aan
                    </Button>
                )}
                {erase ? (
                    <AskedText {...erase} />
                ) : (
                    <AlertDialog onOpenChange={setIsAsking} open={isAsking}>
                        <AlertDialogTrigger
                            render={<Button size="link" variant="link" />}
                        >
                            <span className="link-line-always">
                                Account verwijderen
                            </span>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    Account verwijderen?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    Je naam, contactgegevens, adressen, punten
                                    en verlanglijst gaan weg. Dit kan niet
                                    ongedaan worden gemaakt. Bedragen en
                                    gerechten van je bestellingen moeten we 7
                                    jaar bewaren voor de belasting. We mailen
                                    je eerst een link om dit te bevestigen.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Annuleren</AlertDialogCancel>
                                <AlertDialogAction
                                    aria-disabled={isBusy}
                                    onClick={() => ask(PrivacyKind.Erase)}
                                    variant="dark"
                                >
                                    Stuur de link
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                )}
            </div>
        </AccountPart>
    );
}
