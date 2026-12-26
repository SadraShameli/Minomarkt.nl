'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';
import { LinkKind } from '@minomarkt/shared/values/people';
import {
    type ReactNode,
    useEffect,
    useRef,
    useState,
    useTransition,
} from 'react';

import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { OrderAgainMessages } from '~/features/order-again/order-again-messages';
import { answerInTime } from '~/lib/answer-in-time';
import { unbroken } from '~/lib/unbroken';

import { accountAddress, AccountSection } from '../frame/sections';
import { AuthCard } from '../sign-in/auth-card';
import { AUTH_INTRODUCTION, AUTH_LINK } from '../sign-in/auth-look';
import { AuthTitle } from '../sign-in/auth-title';
import { submitLink } from './actions';
import type { LinkTexts } from './link-texts';

const DEAD_LINKS: readonly ProblemCode[] = [
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
];

const MOMENTS: Readonly<Partial<Record<LinkKind, AccountMoment>>> = {
    [LinkKind.ClaimOrders]: AccountMoment.ClaimOrders,
    [LinkKind.EmailChange]: AccountMoment.EmailChange,
    [LinkKind.EmailUndo]: AccountMoment.EmailUndo,
    [LinkKind.Privacy]: AccountMoment.Privacy,
};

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
                    accountProblemText(
                        answer,
                        MOMENTS[kind] ?? AccountMoment.SignIn,
                    ) ?? GENERAL_FAULT,
                );
            }
        });
    };

    return (
        <>
            <AuthTitle title={title} />
            <AuthCard>
                {done !== null ? (
                    <LinkDone text={done} />
                ) : (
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
                )}
            </AuthCard>
        </>
    );
}
