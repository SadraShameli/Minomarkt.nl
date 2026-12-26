'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import Link from 'next/link';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { accountAddress, AccountSection } from '../frame/sections';
import { CardPart } from '../sign-in/auth-card';
import {
    AUTH_FORM,
    AUTH_INTRODUCTION,
    AUTH_LINK,
} from '../sign-in/auth-look';
import { EmailInput } from '../sign-in/email-field';
import { submitPasswordLink } from './actions';
import { AskPasswordEntry } from './schema';

const INTRODUCTION =
    'Vul je e-mailadres in. We sturen je een link om een nieuw wachtwoord aan te maken.';

export function BackToSignIn() {
    return (
        <Link
            className={AUTH_LINK}
            href={accountAddress(AccountSection.Overview)}
        >
            <span className="link-line-always">Terug naar inloggen</span>
        </Link>
    );
}

interface AskPasswordProps {
    readonly onSent: () => void;
    readonly reason: string | null;
}

export function AskPassword({ onSent, reason }: AskPasswordProps) {
    const id = useId();
    const { formState, handleSubmit, register, setError } =
        useForm<AskPasswordEntry>({
            resolver: zodResolver(AskPasswordEntry),
        });
    const { errors, isSubmitting } = formState;

    const ask = async (entry: AskPasswordEntry): Promise<void> => {
        const answer = await answerInTime(() => submitPasswordLink(entry));
        if (typeof answer === 'string') {
            setError('email', { message: answer }, { shouldFocus: true });
        } else if (isProblem(answer)) {
            const message =
                answer.code === ProblemCode.InvalidEmail
                    ? 'Vul een geldig e-mailadres in.'
                    : (accountProblemText(answer, AccountMoment.SetPassword) ??
                      GENERAL_FAULT);
            setError('email', { message }, { shouldFocus: true });
        } else {
            onSent();
        }
    };

    return (
        <CardPart>
            {reason !== null && (
                <Alert className="mb-space-14" variant="destructive">
                    {reason}
                </Alert>
            )}
            <p className={AUTH_INTRODUCTION}>{wholeEmailWord(INTRODUCTION)}</p>
            <form
                aria-busy={isSubmitting}
                className={AUTH_FORM}
                method="post"
                noValidate
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void handleSubmit(ask)(event);
                }}
            >
                <EmailInput
                    {...register('email')}
                    error={errors.email?.message}
                    id={`${id}-email`}
                />
                <Button
                    aria-disabled={isSubmitting}
                    className="w-full"
                    type="submit"
                    variant="dark"
                >
                    Stuur de link
                </Button>
            </form>
            <div className="mt-space-12">
                <BackToSignIn />
            </div>
        </CardPart>
    );
}
