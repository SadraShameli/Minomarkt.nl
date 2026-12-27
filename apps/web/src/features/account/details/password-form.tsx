'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useMemo, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { FormPasswordField } from '~/components/form-fields';
import { MessageType, showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { FieldGroup } from '~/components/ui/field';
import {
    AccountPart,
    PARTS,
    PartTitle,
    SaveRow,
} from '~/features/account/account-part';
import { submitPasswordLink } from '~/features/account/password/actions';
import { LEAST_LETTERS } from '~/features/account/password/schema';
import { submitPasswordChange } from '~/features/account/server/actions';
import { answerInTime } from '~/lib/answer-in-time';

import { type PasswordChange, passwordChange } from './schema';
import { showFault, useRefusal } from './use-refusal';

function usePasswordLink(email: string) {
    const t = useTranslations('account.details.password');
    const followRefusal = useRefusal();
    const [isAsking, startAsking] = useTransition();

    function ask(): void {
        if (isAsking) {
            return;
        }
        startAsking(async () => {
            const answer = await answerInTime(() =>
                submitPasswordLink({ email }),
            );
            if (typeof answer === 'string') {
                showFault(answer);
            } else if (!isProblem(answer)) {
                showMessage({
                    kind: MessageType.Success,
                    text: wholeEmailWord(t('linkSent')),
                });
            } else if (answer.code === ProblemCode.TooManyAttempts) {
                showMessage({
                    kind: MessageType.Info,
                    text: t('linkSentBefore'),
                });
            } else {
                followRefusal(answer, AccountMoment.SetPassword);
            }
        });
    }

    return { ask, isAsking };
}

type PasswordFormProps = Pick<Account, 'customerId' | 'email' | 'hasPassword'>;

function FirstPassword({ email }: Pick<Account, 'email'>) {
    const t = useTranslations('account.details.password');
    const { ask, isAsking } = usePasswordLink(email);

    return (
        <AccountPart>
            <PartTitle>{t('first')}</PartTitle>
            <div>
                <p className="mb-space-16-20">{t('firstText')}</p>
                <Button
                    aria-disabled={isAsking}
                    onClick={ask}
                    variant="secondary"
                >
                    {t('sendLink')}
                </Button>
            </div>
        </AccountPart>
    );
}

function OtherPassword({ customerId, email }: PasswordFormProps) {
    const problems = useTranslations('problems.account');
    const signIn = useTranslations('signIn');
    const t = useTranslations('account.details');
    const followRefusal = useRefusal();
    const schema = useMemo(() => passwordChange(signIn), [signIn]);
    const link = usePasswordLink(email);
    const { formState, handleSubmit, register, reset, setError } =
        useForm<PasswordChange>({
            defaultValues: { currentPassword: '', password: '', repeated: '' },
            resolver: zodResolver(schema),
        });
    const { errors, isSubmitting } = formState;

    function showProblem(problem: Refusal): void {
        const message = accountProblemText(
            problems,
            problem,
            AccountMoment.SignIn,
        );
        switch (problem.code) {
            case ProblemCode.PasswordTooShort: {
                setError(
                    'password',
                    message === null ? {} : { message },
                    { shouldFocus: true },
                );
                break;
            }
            case ProblemCode.TooManyAttempts:
            case ProblemCode.WrongPassword: {
                setError(
                    'currentPassword',
                    message === null ? {} : { message },
                    { shouldFocus: true },
                );
                break;
            }
            default: {
                followRefusal(problem, AccountMoment.SetPassword);
            }
        }
    }

    async function save({
        currentPassword,
        password,
    }: PasswordChange): Promise<void> {
        const answer = await answerInTime(() =>
            submitPasswordChange({ currentPassword, password }, customerId),
        );
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            showProblem(answer);
        } else {
            showMessage({
                kind: MessageType.Success,
                text: signIn('newPassword.changed'),
            });
            reset();
        }
    }

    return (
        <form
            aria-busy={isSubmitting}
            className={PARTS}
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
            <AccountPart>
                <PartTitle>{t('password.change')}</PartTitle>
                <div>
                    <input
                        autoComplete="username"
                        hidden
                        name="username"
                        readOnly
                        type="text"
                        value={email}
                    />
                    <FieldGroup>
                        <FormPasswordField
                            {...register('currentPassword')}
                            autoComplete="current-password"
                            error={errors.currentPassword?.message}
                            isRequired
                            label={t('currentPassword')}
                        />
                        <FormPasswordField
                            {...register('password')}
                            autoComplete="new-password"
                            error={errors.password?.message}
                            isRequired
                            label={signIn('newPassword.choose.password')}
                            minLength={LEAST_LETTERS}
                        />
                        <FormPasswordField
                            {...register('repeated')}
                            autoComplete="new-password"
                            error={errors.repeated?.message}
                            isRequired
                            label={signIn('newPassword.choose.repeated')}
                            minLength={LEAST_LETTERS}
                        />
                        <Button
                            aria-disabled={link.isAsking}
                            className="tap-target col-span-full inline-block justify-self-start py-space-9-10 text-start large-text:py-space-9-10 large-text:text-start"
                            onClick={link.ask}
                            size="none"
                            variant="plain"
                        >
                            <span className="link-line">
                                {wholeEmailWord(t('password.forgotten'))}
                            </span>
                        </Button>
                    </FieldGroup>
                </div>
            </AccountPart>
            <SaveRow>
                <Button
                    aria-disabled={isSubmitting}
                    type="submit"
                    variant="dark"
                >
                    {signIn('newPassword.choose.button')}
                </Button>
            </SaveRow>
        </form>
    );
}

export function PasswordForm(props: PasswordFormProps) {
    return props.hasPassword ? (
        <OtherPassword {...props} />
    ) : (
        <FirstPassword email={props.email} />
    );
}
