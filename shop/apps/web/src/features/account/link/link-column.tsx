'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';
import {
    type ReactNode,
    useEffect,
    useRef,
    useState,
    useTransition,
} from 'react';

import { NativeForm } from '~/components/page/native-form';
import { wholeEmailWord } from '~/components/page/title-measure';
import { accountProblemText } from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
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
import { OrderAgainMessages } from '~/features/order-again/order-again-messages';
import { answerInTime } from '~/lib/answer-in-time';
import { unbroken } from '~/lib/unbroken';

import { submitLink } from './actions';
import { DEAD_LINKS, momentOfKind } from './link-address';
import type { LinkTexts } from './link-texts';
import { linkWithoutScripts } from './without-scripts';

interface LinkColumnProps {
    readonly email: string | null;
    readonly kind: LinkView['kind'];
    readonly privacyLink: ReactNode;
    readonly texts: LinkTexts;
}

function LinkDone({ text }: { readonly text: string }) {
    const place = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        place.current?.focus();
    }, []);

    return (
        <>
            <p
                className="text-19 text-pretty outline-none"
                ref={place}
                role="status"
                tabIndex={-1}
            >
                {unbroken(wholeEmailWord(text))}
            </p>
            <a
                className={AUTH_LINK}
                href={accountAddress(AccountSection.Overview)}
            >
                <span className="link-line-always">Naar je account</span>
            </a>
            <OrderAgainMessages />
        </>
    );
}

export function LinkColumn({
    email,
    kind,
    privacyLink,
    texts: { button, showsPrivacy, text, title },
}: LinkColumnProps) {
    const [done, setDone] = useState<string | null>(null);
    const [fault, setFault] = useState<string | null>(null);
    const [isBusy, startUsing] = useTransition();

    const use = (): void => {
        startUsing(async () => {
            const answer = await answerInTime(() => submitLink(kind));
            if (typeof answer === 'string') {
                setFault(answer);
            } else if (!isProblem(answer)) {
                if ('address' in answer) {
                    window.location.assign(answer.address);
                } else {
                    setDone(answer.done);
                }
            } else if (DEAD_LINKS.includes(answer.code)) {
                window.location.reload();
            } else {
                setFault(
                    accountProblemText(answer, momentOfKind(kind)) ??
                        GENERAL_FAULT,
                );
            }
        });
    };

    return (
        <>
            <AuthTitle title={title} />
            <AuthCard>
                {done === null ? (
                    <>
                        {fault !== null && (
                            <Alert
                                className="mb-space-14"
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
                                        {email}
                                    </strong>
                                </>
                            )}
                        </p>
                        {showsPrivacy && (
                            <p className={AUTH_INTRODUCTION}>{privacyLink}</p>
                        )}
                        <NativeForm
                            action={linkWithoutScripts.bind(null, kind)}
                            onSend={() => {
                                if (!isBusy) {
                                    use();
                                }
                            }}
                        >
                            <Button
                                aria-disabled={isBusy}
                                className="w-full"
                                type="submit"
                                variant="dark"
                            >
                                {wholeEmailWord(button)}
                            </Button>
                        </NativeForm>
                    </>
                ) : (
                    <LinkDone text={done} />
                )}
            </AuthCard>
        </>
    );
}
