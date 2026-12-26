'use client';

import { useActionState, useState } from 'react';

import { cn } from '~/lib/utils';

import { accountAddress, AccountSection } from '../frame/sections';
import { AuthCard } from './auth-card';
import { AUTH_LINK } from './auth-look';
import { AuthTitle } from './auth-title';
import { MailSent } from './mail-sent';
import { SignInCard, type SignInCardProps } from './sign-in-card';
import { NOTHING_SENT } from './sign-in-state';
import { signInWithoutScripts } from './without-scripts';

const LINK_SENT =
    'Je ontvangt binnen een minuut een e-mail met een link. Klik daarop om verder te gaan.';

const BACK = 'Terug naar inloggen';

interface SignInColumnProps
    extends Omit<SignInCardProps, 'action' | 'earlier' | 'onLinkSent'> {
    readonly heading?: string;
    readonly intro?: string;
}

export function SignInColumn({
    heading,
    intro,
    ...card
}: SignInColumnProps) {
    const { address = null, returnTo } = card;
    const [earlier, action] = useActionState(
        signInWithoutScripts.bind(null, { address, returnTo }),
        NOTHING_SENT,
    );
    const [isSentHere, setIsSent] = useState<boolean | null>(null);
    const isSent = isSentHere ?? earlier.isSent;

    return (
        <>
            <AuthTitle
                title={isSent ? 'E-mail verzonden' : heading || 'Mijn account'}
            />
            {intro && !isSent && (
                <p className="mb-[calc(14px+var(--account-room)*0.024)] max-w-[34em] text-[16px] text-pretty whitespace-pre-line desktop:text-[20px]">
                    {intro}
                </p>
            )}
            <AuthCard>
                {isSent ? (
                    <MailSent text={LINK_SENT}>
                        <button
                            className={cn(AUTH_LINK, 'noscript:hidden')}
                            onClick={() => setIsSent(false)}
                            type="button"
                        >
                            <span className="link-line-always">{BACK}</span>
                        </button>
                        <a
                            className={cn(AUTH_LINK, 'not-noscript:hidden')}
                            href={
                                address ??
                                accountAddress(
                                    AccountSection.Overview,
                                    returnTo,
                                )
                            }
                        >
                            <span className="link-line-always">{BACK}</span>
                        </a>
                    </MailSent>
                ) : (
                    <>
                        <h2 className="mb-[calc(var(--spacing-space-10)+var(--account-room)*0.034)] text-[clamp(18px,5.2vw,24px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance desktop:text-[32px] lowest:mb-2 lowest:text-[28px]">
                            Inloggen of account aanmaken
                        </h2>
                        <SignInCard
                            {...card}
                            action={action}
                            earlier={earlier}
                            onLinkSent={() => setIsSent(true)}
                        />
                    </>
                )}
            </AuthCard>
        </>
    );
}
