'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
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
import { useOwnChange } from '~/features/account/use-own-change';
import { queryKeys } from '~/lib/query/query-keys';

import { type PasswordChange, passwordChange } from './schema';

function usePasswordLink({
    customerId,
    email,
}: Pick<Account, 'customerId' | 'email'>) {
    const t = useTranslations('account.details.password');

    return useOwnChange({
        ask: () => submitPasswordLink({ email }),
        moment: AccountMoment.SetPassword,
        name: 'password-link',
        onDone: () => {
            showMessage({
                kind: MessageType.Success,
                text: wholeEmailWord(t('linkSent')),
            });
        },
        onRefused: ({ code }) => {
            const isAskedBefore = code === ProblemCode.TooManyAttempts;
            if (isAskedBefore) {
                showMessage({
                    kind: MessageType.Info,
                    text: t('linkSentBefore'),
                });
            }
            return isAskedBefore;
        },
        owner: customerId,
        touches: [],
    });
}

type PasswordFormProps = Pick<Account, 'customerId' | 'email' | 'hasPassword'>;

function FirstPassword(person: Pick<Account, 'customerId' | 'email'>) {
    const t = useTranslations('account.details.password');
    const { change, isBusy } = usePasswordLink(person);

    return (
        <AccountPart>
            <PartTitle>{t('first')}</PartTitle>
            <div>
                <p className="mb-space-16-20">{t('firstText')}</p>
                <Button
                    aria-disabled={isBusy}
                    onClick={() => change(undefined)}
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
    const schema = useMemo(() => passwordChange(signIn), [signIn]);
    const link = usePasswordLink({ customerId, email });
    const { formState, handleSubmit, register, reset, setError } =
        useForm<PasswordChange>({
            defaultValues: { currentPassword: '', password: '', repeated: '' },
            resolver: zodResolver(schema),
        });
    const { errors } = formState;

    function showProblem(problem: Refusal): boolean {
        const message = accountProblemText(
            problems,
            problem,
            AccountMoment.SignIn,
        );
        switch (problem.code) {
            case ProblemCode.PasswordTooShort: {
                setError('password', message === null ? {} : { message }, {
                    shouldFocus: true,
                });
                return true;
            }
            case ProblemCode.TooManyAttempts:
            case ProblemCode.WrongPassword: {
                setError(
                    'currentPassword',
                    message === null ? {} : { message },
                    { shouldFocus: true },
                );
                return true;
            }
            default: {
                return false;
            }
        }
    }

    const { change, isBusy } = useOwnChange({
        ask: ({ currentPassword, password }: PasswordChange) =>
            submitPasswordChange({ currentPassword, password }, customerId),
        moment: AccountMoment.SetPassword,
        name: 'password',
        onDone: () => {
            showMessage({
                kind: MessageType.Success,
                text: signIn('newPassword.changed'),
            });
            reset();
        },
        onRefused: showProblem,
        owner: customerId,
        touches: [queryKeys.account(customerId)],
    });

    return (
        <form
            aria-busy={isBusy}
            className={PARTS}
            method="post"
            noValidate
            onSubmit={(event) => {
                void handleSubmit(change)(event);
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
                            aria-disabled={link.isBusy}
                            className="tap-target col-span-full inline-block justify-self-start py-space-9-10 text-start large-text:py-space-9-10 large-text:text-start"
                            onClick={() => link.change(undefined)}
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
                    aria-disabled={isBusy}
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
        <FirstPassword {...props} />
    );
}
