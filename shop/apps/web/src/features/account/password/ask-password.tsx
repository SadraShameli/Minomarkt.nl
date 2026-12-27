'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import Link from 'next/link';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { wholeEmailWord } from '~/components/page/title-measure';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { CardPart } from '~/features/account/sign-in/auth-card';
import {
    AUTH_FORM,
    AUTH_INTRODUCTION,
    AUTH_LINK,
} from '~/features/account/sign-in/auth-look';
import { EmailInput } from '~/features/account/sign-in/email-field';
import { answerInTime } from '~/lib/answer-in-time';

import { submitPasswordLink } from './actions';
import { askFault, AskPasswordEntry } from './schema';
import type { AskState } from './without-scripts';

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
    readonly action: (data: FormData) => void;
    readonly earlier: AskState;
    readonly onSent: () => void;
    readonly reason: string | null;
}

export function AskPassword({
    action,
    earlier,
    onSent,
    reason,
}: AskPasswordProps) {
    const id = useId();
    const { formState, handleSubmit, register, setError } =
        useForm<AskPasswordEntry>({
            defaultValues: { email: earlier.email },
            resolver: zodResolver(AskPasswordEntry),
        });
    const { errors, isSubmitted, isSubmitting } = formState;
    const earlierFault = isSubmitted ? undefined : earlier.fault;

    const ask = async (entry: AskPasswordEntry): Promise<void> => {
        const answer = await answerInTime(() => submitPasswordLink(entry));
        if (typeof answer === 'string') {
            setError('email', { message: answer }, { shouldFocus: true });
        } else if (isProblem(answer)) {
            setError(
                'email',
                { message: askFault(answer) },
                { shouldFocus: true },
            );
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
                action={action}
                aria-busy={isSubmitting}
                className={AUTH_FORM}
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
                    defaultValue={earlier.email}
                    error={errors.email?.message ?? earlierFault ?? undefined}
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
