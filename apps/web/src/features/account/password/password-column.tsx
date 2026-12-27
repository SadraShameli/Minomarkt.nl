'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { ButtonLink } from '~/components/page/button-link';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { AuthCard } from '~/features/account/sign-in/auth-card';
import { AuthTitle } from '~/features/account/sign-in/auth-title';
import { MailSent } from '~/features/account/sign-in/mail-sent';

import { AskPassword, BackToSignIn } from './ask-password';
import { NewPasswordForm } from './new-password';

const PasswordStep = {
    Ask: 'ask',
    New: 'new',
    Saved: 'saved',
    Sent: 'sent',
} as const;

type PasswordStep = (typeof PasswordStep)[keyof typeof PasswordStep];

const TITLES = {
    [PasswordStep.Ask]: 'newPassword.ask.title',
    [PasswordStep.New]: 'newPassword.choose.title',
    [PasswordStep.Saved]: 'newPassword.saved.title',
    [PasswordStep.Sent]: 'sent.title',
} as const satisfies Readonly<Record<PasswordStep, string>>;

function PasswordSaved() {
    const t = useTranslations('signIn.newPassword');
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <div
            className="grid gap-space-16-20 text-17-19 outline-none"
            ref={place}
            tabIndex={-1}
        >
            <p role="status">{t('changed')}</p>
            <ButtonLink
                as="a"
                className="w-full"
                href={accountAddress(AccountSection.Overview)}
                variant="dark"
            >
                {t('saved.toAccount')}
            </ButtonLink>
            <ArrivedMessages />
        </div>
    );
}

interface PasswordColumnProps {
    readonly email: string | null;
    readonly reason: string | null;
    readonly undone: string | null;
}

export function PasswordColumn({ email, reason, undone }: PasswordColumnProps) {
    const t = useTranslations('signIn');
    const [deadLink, setDeadLink] = useState(reason);
    const [step, setStep] = useState<PasswordStep>(
        email === null ? PasswordStep.Ask : PasswordStep.New,
    );

    return (
        <>
            <AuthTitle title={t(TITLES[step])} />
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
                        introduction={undone ?? t('newPassword.choose.text')}
                        onDeadLink={(text) => {
                            setDeadLink(text);
                            setStep(PasswordStep.Ask);
                        }}
                        onSaved={() => setStep(PasswordStep.Saved)}
                    />
                )}
                {step === PasswordStep.Saved && <PasswordSaved />}
                {step === PasswordStep.Sent && (
                    <MailSent text={t('newPassword.sent')}>
                        <BackToSignIn />
                    </MailSent>
                )}
            </AuthCard>
        </>
    );
}
