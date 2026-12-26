'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useId, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { MessageType, showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import { FieldGroup } from '~/components/ui/field';
import { answerInTime } from '~/lib/answer-in-time';

import { AccountPart, PARTS, PartTitle, SaveRow } from '../account-part';
import { submitPasswordLink } from '../password/actions';
import { LEAST_LETTERS } from '../password/schema';
import { PasswordField } from '../sign-in/password-field';
import { submitPasswordChange } from './actions';
import { followRefusal, showFault } from './follow-refusal';
import { PasswordChange } from './schema';

const LINK_SENT =
    'We hebben je een e-mail gestuurd met een link om je wachtwoord te kiezen.';
const LINK_SENT_BEFORE =
    'We hebben je net al een link gestuurd. Wacht even voordat je een nieuwe aanvraagt.';

function usePasswordLink(email: string) {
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
                    text: wholeEmailWord(LINK_SENT),
                });
            } else if (answer.code === ProblemCode.TooManyAttempts) {
                showMessage({
                    kind: MessageType.Info,
                    text: LINK_SENT_BEFORE,
                });
            } else {
                followRefusal(answer, AccountMoment.SetPassword);
            }
        });
    }

    return { ask, isAsking };
}

type PasswordFormProps = Pick<
    Account,
    'customerId' | 'email' | 'hasPassword'
>;

function FirstPassword({ email }: Pick<Account, 'email'>) {
    const { ask, isAsking } = usePasswordLink(email);

    return (
        <AccountPart>
            <PartTitle>Wachtwoord instellen</PartTitle>
            <div>
                <p className="mb-space-20">
                    Je hebt nog geen eigen wachtwoord. We mailen je een link om
                    er een te kiezen.
                </p>
                <Button
                    aria-disabled={isAsking}
                    onClick={ask}
                    variant="secondary"
                >
                    Stuur de link
                </Button>
            </div>
        </AccountPart>
    );
}

function OtherPassword({ customerId, email }: PasswordFormProps) {
    const id = useId();
    const link = usePasswordLink(email);
    const { formState, handleSubmit, register, reset, setError } =
        useForm<PasswordChange>({
            defaultValues: { currentPassword: '', password: '', repeated: '' },
            resolver: zodResolver(PasswordChange),
        });
    const { errors, isSubmitting } = formState;

    function showProblem(problem: Refusal): void {
        const message = accountProblemText(problem, AccountMoment.SignIn);
        switch (problem.code) {
            case ProblemCode.PasswordTooShort:
                setError(
                    'password',
                    { message: message ?? undefined },
                    { shouldFocus: true },
                );
                break;
            case ProblemCode.TooManyAttempts:
            case ProblemCode.WrongPassword:
                setError(
                    'currentPassword',
                    { message: message ?? undefined },
                    { shouldFocus: true },
                );
                break;
            default:
                followRefusal(problem, AccountMoment.SetPassword);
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
                text: 'Je wachtwoord is gewijzigd.',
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
                <PartTitle>Wachtwoord wijzigen</PartTitle>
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
                        <PasswordField
                            {...register('currentPassword')}
                            autoComplete="current-password"
                            error={errors.currentPassword?.message}
                            id={`${id}-current`}
                            label="Huidig wachtwoord"
                        />
                        <PasswordField
                            {...register('password')}
                            autoComplete="new-password"
                            error={errors.password?.message}
                            id={`${id}-new`}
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
                        <button
                            aria-disabled={link.isAsking}
                            className="tap-target col-span-full justify-self-start py-space-10 text-left font-bold noscript:hidden"
                            onClick={link.ask}
                            type="button"
                        >
                            <span className="link-line">
                                {wholeEmailWord(
                                    'Wachtwoord vergeten? Stuur een link per e-mail',
                                )}
                            </span>
                        </button>
                    </FieldGroup>
                </div>
            </AccountPart>
            <SaveRow>
                <Button
                    aria-disabled={isSubmitting}
                    type="submit"
                    variant="dark"
                >
                    Wachtwoord opslaan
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
