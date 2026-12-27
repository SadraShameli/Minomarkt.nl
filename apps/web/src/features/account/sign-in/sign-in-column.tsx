'use client';

import { useState } from 'react';

import { Button } from '~/components/ui/button';

import { AuthCard } from './auth-card';
import { AUTH_LINK } from './auth-look';
import { AuthTitle } from './auth-title';
import { MailSent } from './mail-sent';
import { SignInCard, type SignInCardProps } from './sign-in-card';

const LINK_SENT =
    'Je ontvangt binnen een minuut een e-mail met een link. Klik daarop om verder te gaan.';

const BACK = 'Terug naar inloggen';

interface SignInColumnProps extends Omit<SignInCardProps, 'onLinkSent'> {
    readonly heading?: string;
    readonly intro?: string;
}

export function SignInColumn({ heading, intro, ...card }: SignInColumnProps) {
    const [isSent, setIsSent] = useState(false);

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
                        <Button
                            className={AUTH_LINK}
                            onClick={() => setIsSent(false)}
                            size="none"
                            variant="plain"
                        >
                            <span className="link-line-always">{BACK}</span>
                        </Button>
                    </MailSent>
                ) : (
                    <>
                        <h2 className="mb-[calc(var(--spacing-space-9-10)+var(--account-room)*0.034)] text-[clamp(18px,5.2vw,24px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance desktop:text-[32px] lowest:mb-2 lowest:text-[28px]">
                            Inloggen of account aanmaken
                        </h2>
                        <SignInCard
                            {...card}
                            onLinkSent={() => setIsSent(true)}
                        />
                    </>
                )}
            </AuthCard>
        </>
    );
}
