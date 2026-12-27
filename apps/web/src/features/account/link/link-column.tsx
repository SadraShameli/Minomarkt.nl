'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import {
    type ReactNode,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    useTransition,
} from 'react';

import { ArrivedMessages } from '~/components/messages/arrived-messages';
import { PlainLink } from '~/components/page/plain-link';
import { wholeEmailWord } from '~/components/page/title-measure';
import { accountProblemText } from '~/components/problem-text/account';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Spinner } from '~/components/ui/spinner';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { AuthCard } from '~/features/account/sign-in/auth-card';
import {
    AUTH_INTRODUCTION,
    AUTH_LINK,
} from '~/features/account/sign-in/auth-look';
import { AuthTitle } from '~/features/account/sign-in/auth-title';
import { answerInTime } from '~/lib/answer-in-time';
import { replaceAddress } from '~/lib/i18n/open-address';
import { unbroken } from '~/lib/unbroken';

import { submitLink } from './actions';
import { DEAD_LINKS, momentOfKind } from './link-address';
import type { LinkTexts } from './link-texts';

interface LinkColumnProps {
    readonly email: string | null;
    readonly kind: LinkView['kind'];
    readonly privacyLink: ReactNode;
    readonly texts: LinkTexts;
}

function needsOtherPage(kind: LinkKind, { code }: Refusal): boolean {
    return (
        DEAD_LINKS.includes(code) ||
        (kind === LinkKind.EmailChange && code === ProblemCode.NotAllowed)
    );
}

function SigningIn({ email }: { readonly email: string | null }) {
    const t = useTranslations('link');

    return (
        <p
            className="flex items-center gap-space-12-14 text-17-19"
            role="status"
        >
            <Spinner
                aria-hidden
                className="size-size-22-24 flex-none border-3"
                role="presentation"
            />
            <span>
                {email === null
                    ? t('signingIn')
                    : t.rich('signingInAs', {
                          email,
                          strong: (words) => (
                              <strong className="font-bold wrap-anywhere">
                                  <bdi>{words}</bdi>
                              </strong>
                          ),
                      })}
            </span>
        </p>
    );
}

function LinkDone({ text }: { readonly text: string }) {
    const t = useTranslations('link');
    const place = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <>
            <p
                className="text-17-19 text-pretty outline-none"
                ref={place}
                role="status"
                tabIndex={-1}
            >
                {unbroken(wholeEmailWord(text))}
            </p>
            <PlainLink
                className={AUTH_LINK}
                href={accountAddress(AccountSection.Overview)}
            >
                <span className="link-line-always">{t('toAccount')}</span>
            </PlainLink>
            <ArrivedMessages />
        </>
    );
}

export function LinkColumn({
    email,
    kind,
    privacyLink,
    texts: { button, showsPrivacy, text, title },
}: LinkColumnProps) {
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const [done, setDone] = useState<string | null>(null);
    const [fault, setFault] = useState<string | null>(null);
    const [isBusy, startUsing] = useTransition();
    const hasStarted = useRef(false);
    const startsItself = kind === LinkKind.SignIn && !showsPrivacy;

    const use = (): void => {
        startUsing(async () => {
            const answer = await answerInTime(() => submitLink(kind));
            if (typeof answer === 'string') {
                setFault(answer);
            } else if (!isProblem(answer)) {
                if ('address' in answer) {
                    replaceAddress(answer.address);
                } else {
                    setDone(answer.done);
                }
            } else if (needsOtherPage(kind, answer)) {
                window.location.reload();
            } else {
                setFault(
                    accountProblemText(problems, answer, momentOfKind(kind)) ??
                        faults('general'),
                );
            }
        });
    };

    const start = useEffectEvent(use);

    useEffect(() => {
        if (startsItself && !hasStarted.current) {
            hasStarted.current = true;
            start();
        }
    }, [startsItself]);

    if (startsItself && fault === null) {
        return (
            <>
                <AuthTitle title={title} />
                <AuthCard>
                    <SigningIn email={email} />
                </AuthCard>
            </>
        );
    }

    return (
        <>
            <AuthTitle title={title} />
            <AuthCard>
                {done === null ? (
                    <>
                        {fault !== null && (
                            <Alert
                                className="mb-space-12-14"
                                variant="destructive"
                            >
                                {wholeEmailWord(fault)}
                            </Alert>
                        )}
                        <p className={AUTH_INTRODUCTION}>
                            {unbroken(wholeEmailWord(text))}
                            {email !== null && (
                                <>
                                    {' '}
                                    <strong className="font-bold wrap-anywhere">
                                        <bdi>{email}</bdi>
                                    </strong>
                                </>
                            )}
                        </p>
                        {showsPrivacy && (
                            <p className={AUTH_INTRODUCTION}>{privacyLink}</p>
                        )}
                        <Button
                            aria-disabled={isBusy}
                            className="w-full"
                            onClick={() => {
                                if (!isBusy) {
                                    use();
                                }
                            }}
                            variant="dark"
                        >
                            {wholeEmailWord(button)}
                        </Button>
                    </>
                ) : (
                    <LinkDone text={done} />
                )}
            </AuthCard>
        </>
    );
}
