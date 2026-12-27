'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';

import { FormPasswordField } from '~/components/form-fields';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { DEAD_LINKS } from '~/features/account/link/link-address';
import { CardPart } from '~/features/account/sign-in/auth-card';
import {
    AUTH_FORM,
    AUTH_INTRODUCTION,
} from '~/features/account/sign-in/auth-look';
import { answerInTime } from '~/lib/answer-in-time';

import { submitNewPassword } from './actions';
import {
    LEAST_LETTERS,
    newPasswordEntry,
    type NewPasswordEntry,
} from './schema';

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
    const faults = useTranslations('faults');
    const problems = useTranslations('problems.account');
    const t = useTranslations('signIn');
    const schema = useMemo(() => newPasswordEntry(t), [t]);
    const { formState, handleSubmit, register, setError } =
        useForm<NewPasswordEntry>({
            resolver: zodResolver(schema),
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
            accountProblemText(problems, answer, AccountMoment.SetPassword) ??
            faults('general');
        if (DEAD_LINKS.includes(answer.code)) {
            onDeadLink(message);
        } else {
            setError('password', { message }, { shouldFocus: true });
        }
    };

    return (
        <CardPart>
            <p className={AUTH_INTRODUCTION}>{wholeEmailWord(introduction)}</p>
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
                <FormPasswordField
                    {...register('password')}
                    autoComplete="new-password"
                    error={errors.password?.message}
                    isRequired
                    label={t('newPassword.choose.password')}
                    minLength={LEAST_LETTERS}
                />
                <FormPasswordField
                    {...register('repeated')}
                    autoComplete="new-password"
                    error={errors.repeated?.message}
                    isRequired
                    label={t('newPassword.choose.repeated')}
                    minLength={LEAST_LETTERS}
                />
                <Button
                    aria-disabled={isSubmitting}
                    className="w-full"
                    type="submit"
                    variant="dark"
                >
                    {t('newPassword.choose.button')}
                </Button>
            </form>
        </CardPart>
    );
}
