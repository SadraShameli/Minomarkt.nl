'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import { ButtonLink } from '~/components/page/button-link';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { AuthCard } from '~/features/account/sign-in/auth-card';
import { AuthTitle } from '~/features/account/sign-in/auth-title';
import { MailSent } from '~/features/account/sign-in/mail-sent';
import { OrderAgainMessages } from '~/features/order-again/order-again-messages';

import { AskPassword, BackToSignIn } from './ask-password';
import { PASSWORD_CHANGED } from './link-texts';
import { NewPasswordForm } from './new-password';
import { askPasswordWithoutScripts, type AskState } from './without-scripts';

const NOTHING_ASKED: AskState = { email: '', fault: null, isSent: false };

const LINK_SENT =
    'Als er een account bestaat voor dit e-mailadres, ontvang je een e-mail met een link om je wachtwoord opnieuw in te stellen.';

const PasswordStep = {
    Ask: 'ask',
    New: 'new',
    Saved: 'saved',
    Sent: 'sent',
} as const;

type PasswordStep = (typeof PasswordStep)[keyof typeof PasswordStep];

const TITLES: Readonly<Record<PasswordStep, string>> = {
    [PasswordStep.Ask]: 'Wachtwoord vergeten',
    [PasswordStep.New]: 'Nieuw wachtwoord instellen',
    [PasswordStep.Saved]: 'Wachtwoord opgeslagen',
    [PasswordStep.Sent]: 'E-mail verzonden',
};

function PasswordSaved() {
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <div
            className="grid gap-space-20 text-19 outline-none"
            ref={place}
            tabIndex={-1}
        >
            <p role="status">{PASSWORD_CHANGED}</p>
            <ButtonLink
                as="a"
                className="w-full"
                href={accountAddress(AccountSection.Overview)}
                variant="dark"
            >
                Naar je account
            </ButtonLink>
            <OrderAgainMessages />
        </div>
    );
}

interface PasswordColumnProps {
    readonly email: string | null;
    readonly reason: string | null;
    readonly undone: string | null;
}

export function PasswordColumn({ email, reason, undone }: PasswordColumnProps) {
    const [deadLink, setDeadLink] = useState(reason);
    const [asked, askAction] = useActionState(
        askPasswordWithoutScripts,
        NOTHING_ASKED,
    );
    const [ownStep, setStep] = useState<PasswordStep>(
        email === null ? PasswordStep.Ask : PasswordStep.New,
    );
    const isAskedBefore = ownStep === PasswordStep.Ask && asked.isSent;
    const step = isAskedBefore ? PasswordStep.Sent : ownStep;

    return (
        <>
            <AuthTitle title={TITLES[step]} />
            <AuthCard>
                {step === PasswordStep.Ask && (
                    <AskPassword
                        action={askAction}
                        earlier={asked}
                        onSent={() => setStep(PasswordStep.Sent)}
                        reason={deadLink}
                    />
                )}
                {step === PasswordStep.New && (
                    <NewPasswordForm
                        email={email ?? ''}
                        introduction={
                            undone ??
                            'Kies een nieuw wachtwoord voor je account.'
                        }
                        onDeadLink={(text) => {
                            setDeadLink(text);
                            setStep(PasswordStep.Ask);
                        }}
                        onSaved={() => setStep(PasswordStep.Saved)}
                    />
                )}
                {step === PasswordStep.Saved && <PasswordSaved />}
                {step === PasswordStep.Sent && (
                    <MailSent text={LINK_SENT}>
                        <BackToSignIn />
                    </MailSent>
                )}
            </AuthCard>
        </>
    );
}
