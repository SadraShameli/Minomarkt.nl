'use client';

import { useEffect, useRef, useState } from 'react';

import { buttonVariants } from '~/components/ui/button';

import { accountAddress, AccountSection } from '../frame/sections';
import { AuthCard } from '../sign-in/auth-card';
import { AuthTitle } from '../sign-in/auth-title';
import { MailSent } from '../sign-in/mail-sent';
import { AskPassword, BackToSignIn } from './ask-password';
import { NewPasswordForm } from './new-password';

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
            <p role="status">Je wachtwoord is gewijzigd.</p>
            <a
                className={buttonVariants({
                    className: 'w-full',
                    variant: 'dark',
                })}
                href={accountAddress(AccountSection.Overview)}
            >
                Naar je account
            </a>
        </div>
    );
}

interface PasswordColumnProps {
    readonly email: string | null;
    readonly reason: string | null;
    readonly introduction: string | null;
}

export function PasswordColumn({
    email,
    introduction,
    reason,
}: PasswordColumnProps) {
    const [deadLink, setDeadLink] = useState(reason);
    const [step, setStep] = useState<PasswordStep>(
        email === null ? PasswordStep.Ask : PasswordStep.New,
    );

    return (
        <>
            <AuthTitle title={TITLES[step]} />
            <AuthCard>
                {step === PasswordStep.Ask && (
                    <AskPassword
                        onSent={() => setStep(PasswordStep.Sent)}
                        reason={deadLink}
                    />
                )}
                {step === PasswordStep.New && (
                    <NewPasswordForm
                        email={email ?? ''}
                        introduction={
                            introduction ??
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
