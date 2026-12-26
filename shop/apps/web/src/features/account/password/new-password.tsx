'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { answerInTime } from '~/lib/answer-in-time';

import { CardPart } from '../sign-in/auth-card';
import { AUTH_FORM, AUTH_INTRODUCTION } from '../sign-in/auth-look';
import { PasswordField } from '../sign-in/password-field';
import { submitNewPassword } from './actions';
import { LEAST_LETTERS, NewPasswordEntry } from './schema';

const DEAD_LINKS: readonly ProblemCode[] = [
    ProblemCode.LinkExpired,
    ProblemCode.LinkUnknown,
    ProblemCode.LinkUsed,
];

interface NewPasswordProps {
    readonly email: string;
    readonly introduction: string;
    readonly onDeadLink: (reason: string) => void;
    readonly onSaved: () => void;
}

export function NewPasswordForm({
    email,
    introduction,
    onDeadLink,
    onSaved,
}: NewPasswordProps) {
    const id = useId();
    const { formState, handleSubmit, register, setError } =
        useForm<NewPasswordEntry>({
            resolver: zodResolver(NewPasswordEntry),
        });
    const { errors, isSubmitting } = formState;

    const save = async ({ password }: NewPasswordEntry): Promise<void> => {
        const answer = await answerInTime(() => submitNewPassword(password));
        if (typeof answer === 'string') {
            setError('password', { message: answer }, { shouldFocus: true });
            return;
        }
        if (!isProblem(answer)) {
            onSaved();
            return;
        }
        const message =
            accountProblemText(answer, AccountMoment.SetPassword) ??
            GENERAL_FAULT;
        if (DEAD_LINKS.includes(answer.code)) {
            onDeadLink(message);
        } else {
            setError('password', { message }, { shouldFocus: true });
        }
    };

    return (
        <CardPart>
            <p className={AUTH_INTRODUCTION}>
                {wholeEmailWord(introduction)}
            </p>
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
                    void handleSubmit(save)(event);
                }}
            >
                <input
                    autoComplete="username"
                    hidden
                    name="username"
                    readOnly
                    type="text"
                    value={email}
                />
                <PasswordField
                    {...register('password')}
                    autoComplete="new-password"
                    error={errors.password?.message}
                    id={`${id}-password`}
                    label="Nieuw wachtwoord"
                    minLength={LEAST_LETTERS}
                />
                <PasswordField
                    {...register('repeated')}
                    autoComplete="new-password"
                    error={errors.repeated?.message}
                    id={`${id}-repeated`}
                    label="Bevestig nieuw wachtwoord"
                    minLength={LEAST_LETTERS}
                />
                <Button
                    aria-disabled={isSubmitting}
                    className="w-full"
                    type="submit"
                    variant="dark"
                >
                    Wachtwoord opslaan
                </Button>
            </form>
        </CardPart>
    );
}
