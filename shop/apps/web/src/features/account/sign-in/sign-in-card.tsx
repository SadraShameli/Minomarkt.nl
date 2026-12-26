'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';
import type * as z from 'zod';

import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Alert } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import { Field, FieldLabel } from '~/components/ui/field';
import { answerInTime } from '~/lib/answer-in-time';
import { cn } from '~/lib/utils';

import { returnAddress } from '../frame/sections';
import { submitPassword, submitSignInLink } from './actions';
import { CardPart } from './auth-card';
import { AUTH_FORM, AUTH_LINK } from './auth-look';
import { EmailInput } from './email-field';
import { PasswordPart } from './password-part';
import { LinkEntry, PasswordEntry, type SignInEntry } from './schema';

const SESSION_ENDED =
    'Je was intussen uitgelogd. Log in, dan ga je verder waar je was.';

const NO_LINK_TODAY: readonly ProblemCode[] = [
    ProblemCode.MailLimit,
    ProblemCode.MessageOff,
];

export interface SignInCardProps {
    readonly address?: string;
    readonly googleButton?: ReactNode;
    readonly hasEnded?: boolean;
    readonly onLinkSent: () => void;
    readonly returnTo: AccountPlace;
}

export function SignInCard({
    address,
    googleButton,
    hasEnded = false,
    onLinkSent,
    returnTo,
}: SignInCardProps) {
    const id = useId();
    const [isPasswordShown, setIsPasswordShown] = useState(false);
    const schema: z.ZodType<SignInEntry, SignInEntry> = isPasswordShown
        ? PasswordEntry
        : LinkEntry;
    const {
        clearErrors,
        control,
        formState,
        getValues,
        handleSubmit,
        register,
        setError,
        setFocus,
    } = useForm<SignInEntry>({
        defaultValues: { staySignedIn: false },
        resolver: zodResolver(schema),
    });
    const { errors, isSubmitting } = formState;

    useEffect(() => {
        if (getValues('password')) {
            setIsPasswordShown(true);
        }
    }, [getValues]);

    const change = (isShown: boolean): void => {
        flushSync(() => {
            clearErrors();
            setIsPasswordShown(isShown);
        });
        setFocus(isShown && getValues('email') ? 'password' : 'email');
    };

    const showProblem = (problem: Refusal): void => {
        const isPassword = problem.code === ProblemCode.SignInFailed;
        const message =
            accountProblemText(problem, AccountMoment.SignIn) ??
            (problem.code === ProblemCode.InvalidEmail
                ? 'Vul een geldig e-mailadres in.'
                : GENERAL_FAULT);
        if (!isPasswordShown && NO_LINK_TODAY.includes(problem.code)) {
            flushSync(() => setIsPasswordShown(true));
        }
        setError(
            isPassword ? 'password' : 'email',
            { message },
            { shouldFocus: true },
        );
    };

    const send = async (entry: SignInEntry): Promise<void> => {
        const { email, password, staySignedIn } = entry;
        const answer = await answerInTime(() =>
            isPasswordShown
                ? submitPassword({ email, password, staySignedIn })
                : submitSignInLink({ email, returnTo }),
        );
        if (typeof answer === 'string') {
            setError('email', { message: answer }, { shouldFocus: true });
        } else if (isProblem(answer)) {
            showProblem(answer);
        } else if (isPasswordShown) {
            window.location.assign(address ?? returnAddress(returnTo));
        } else {
            onLinkSent();
        }
    };

    return (
        <>
            {hasEnded && <Alert className="mb-space-14">{SESSION_ENDED}</Alert>}
            {googleButton && !isPasswordShown && (
                <CardPart>
                    {googleButton}
                    <p className="mt-[calc(8px+var(--account-room)*0.03)] mb-[calc(4px+var(--account-room)*0.03)] text-center text-16 leading-[1.3] smallest:mt-[5px] smallest:mb-0 smallest:text-[14px] lowest:mt-[5px] lowest:mb-0">
                        {wholeEmailWord('of met je e-mailadres')}
                    </p>
                </CardPart>
            )}
            <form
                aria-busy={isSubmitting}
                className={AUTH_FORM}
                data-sign-in-form=""
                method="post"
                noValidate
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void handleSubmit(send)(event);
                }}
            >
                <CardPart>
                    <EmailInput
                        {...register('email')}
                        error={errors.email?.message}
                        id={`${id}-email`}
                    />
                </CardPart>
                {!isPasswordShown && (
                    <CardPart className="grid gap-[inherit]">
                        <Button
                            aria-disabled={isSubmitting}
                            className="w-full"
                            type="submit"
                            variant="dark"
                        >
                            Ga verder
                        </Button>
                        <p className="text-16 leading-[1.35] text-pretty">
                            We mailen je een link om in te loggen of een account
                            te maken.
                        </p>
                    </CardPart>
                )}
                <CardPart className="grid gap-[inherit]">
                    <PasswordPart
                        field={{
                            ...register('password', {
                                onChange: () => setIsPasswordShown(true),
                            }),
                            error: errors.password?.message,
                            id: `${id}-password`,
                        }}
                        isBusy={isSubmitting}
                        isShown={isPasswordShown}
                        staySignedIn={
                            <Controller
                                control={control}
                                name="staySignedIn"
                                render={({
                                    field: { onChange, value, ...field },
                                }) => (
                                    <Field
                                        className="min-h-touch items-center"
                                        orientation="horizontal"
                                    >
                                        <Checkbox
                                            {...field}
                                            checked={value}
                                            id={`${id}-stay`}
                                            onCheckedChange={onChange}
                                        />
                                        <FieldLabel htmlFor={`${id}-stay`}>
                                            Ingelogd blijven
                                        </FieldLabel>
                                    </Field>
                                )}
                            />
                        }
                    />
                    <button
                        className={cn(AUTH_LINK, 'justify-self-start noscript:hidden')}
                        onClick={() => change(!isPasswordShown)}
                        type="button"
                    >
                        <span className="link-line-always text-left">
                            {wholeEmailWord(
                                isPasswordShown
                                    ? 'Liever een link per e-mail?'
                                    : 'Liever inloggen met een wachtwoord?',
                            )}
                        </span>
                    </button>
                </CardPart>
            </form>
        </>
    );
}
