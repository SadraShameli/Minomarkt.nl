'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '~/components/ui/button';

import { AuthCard } from './auth-card';
import { AUTH_LINK } from './auth-look';
import { AuthTitle } from './auth-title';
import { MailSent } from './mail-sent';
import { SignInCard, type SignInCardProps } from './sign-in-card';

interface SignInColumnProps extends Omit<SignInCardProps, 'onLinkSent'> {
    readonly heading?: string | undefined;
    readonly intro?: string | undefined;
}

export function SignInColumn({ heading, intro, ...card }: SignInColumnProps) {
    const t = useTranslations('signIn');
    const [isSent, setIsSent] = useState(false);

    return (
        <>
            <AuthTitle
                title={isSent ? t('sent.title') : heading || t('title')}
            />
            {intro && !isSent && (
                <p className="mb-[calc(14px+var(--account-room)*0.024)] max-w-[34em] text-[16px] text-pretty whitespace-pre-line desktop:text-[20px]">
                    {intro}
                </p>
            )}
            <AuthCard>
                {isSent ? (
                    <MailSent text={t('sent.text')}>
                        <Button
                            className={AUTH_LINK}
                            onClick={() => setIsSent(false)}
                            size="none"
                            variant="plain"
                        >
                            <span className="link-line-always">
                                {t('sent.back')}
                            </span>
                        </Button>
                    </MailSent>
                ) : (
                    <>
                        <h2 className="mb-[calc(var(--spacing-space-9-10)+var(--account-room)*0.034)] text-[clamp(18px,5.2vw,24px)] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance desktop:text-[32px] lowest:mb-2 lowest:text-[28px]">
                            {t('card.title')}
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
