'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useId } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import {
    AccountMoment,
    accountProblemText,
} from '~/components/problem-text/account';
import { Button } from '~/components/ui/button';
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import {
    AccountPart,
    PART_TEXT,
    PARTS,
    PartTitle,
    SaveRow,
} from '~/features/account/account-part';
import { AddressFields } from '~/features/account/addresses/address-fields';
import { keepDraft, takeDraft } from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { PasswordField } from '~/features/account/sign-in/password-field';
import { answerInTime } from '~/lib/answer-in-time';

import { submitDetails } from './actions';
import { followRefusal, showFault } from './follow-refusal';
import { savedMessage } from './saved-text';
import {
    ADDRESS_NAMES,
    checkedDetails,
    DetailsDraft,
    type DetailsEntry,
    detailsOf,
    NAME_LABELS,
    PASSWORD_FOR_EMAIL,
} from './schema';

const NAMES = [
    { autoComplete: 'given-name', name: 'firstName', width: 'half' },
    { autoComplete: 'family-name', name: 'lastName', width: 'half' },
    { autoComplete: 'nickname', name: 'displayName', width: 'wide' },
] as const;

const NO_CONFIRMATION =
    'We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw.';

interface DetailsFormProps {
    readonly account: Account;
    readonly address: MedusaAddress | null;
    readonly hasSearch: boolean;
}

export function DetailsForm({ account, address, hasSearch }: DetailsFormProps) {
    const id = useId();
    const router = useRouter();
    const stored = detailsOf(account, address);
    const form = useForm<DetailsEntry>({
        defaultValues: stored,
        resolver: zodResolver(checkedDetails(account)),
    });
    const { defaultValues, errors, isSubmitting } = form.formState;
    const emailError = errors.email?.message;
    const draftOwner = {
        address: accountAddress(AccountSection.Details),
        customerId: account.customerId,
    };

    const takeEarlier = useEffectEvent(() => {
        const draft = DetailsDraft.safeParse(takeDraft(draftOwner));
        if (draft.success) {
            form.reset(
                { ...stored, ...draft.data },
                { keepDefaultValues: true },
            );
        }
    });

    useEffect(() => {
        takeEarlier();
    }, []);

    function follow(problem: Refusal): void {
        if (problem.code === ProblemCode.NotAllowed) {
            keepDraft(draftOwner, form.getValues());
        }
        followRefusal(problem);
        if (problem.code === ProblemCode.ChangedMeanwhile) {
            router.refresh();
        }
    }

    function showEmailProblem(problem: Refusal): void {
        const text = accountProblemText(problem, AccountMoment.EmailChange);
        const explain = (name: 'currentPassword' | 'email', message: string) =>
            form.setError(name, { message }, { shouldFocus: true });
        switch (problem.code) {
            case ProblemCode.AddressInUse: {
                explain('email', text ?? NO_CONFIRMATION);
                break;
            }
            case ProblemCode.DetailsMissing:
            case ProblemCode.WrongPassword: {
                explain('currentPassword', text ?? PASSWORD_FOR_EMAIL);
                break;
            }
            case ProblemCode.InvalidEmail: {
                explain('email', 'Vul een geldig e-mailadres in.');
                break;
            }
            case ProblemCode.NotAllowed: {
                follow(problem);
                break;
            }
            default: {
                showFault(text ?? NO_CONFIRMATION);
            }
        }
    }

    function confirm(newEmail: string | null): void {
        showMessage({
            ...savedMessage(newEmail),
            stays: newEmail !== null,
        });
        form.reset({
            ...form.getValues(),
            currentPassword: '',
            email: account.email,
        });
        router.refresh();
    }

    async function save(entry: DetailsEntry): Promise<void> {
        const answer = await answerInTime(() =>
            submitDetails({ entry, owner: account.customerId }),
        );
        if (typeof answer === 'string') {
            showFault(answer);
        } else if (isProblem(answer)) {
            follow(answer);
        } else if (answer.emailProblem !== null) {
            showEmailProblem(answer.emailProblem);
        } else {
            confirm(answer.newEmail);
        }
    }

    return (
        <FormProvider {...form}>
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
                    void form.handleSubmit(save)(event);
                }}
            >
                <AccountPart>
                    <div>
                        <PartTitle>Account</PartTitle>
                        <p className={PART_TEXT}>
                            Werk je naam en {wholeEmailWord('e-mailadres')} bij.
                        </p>
                    </div>
                    <FieldGroup>
                        {NAMES.map(({ autoComplete, name, width }) => {
                            const error = errors[name]?.message;
                            return (
                                <Field
                                    data-invalid={error !== undefined}
                                    key={name}
                                    width={width}
                                >
                                    <FieldLabel>
                                        {NAME_LABELS[name]}
                                        <span aria-hidden> *</span>
                                    </FieldLabel>
                                    <Input
                                        {...form.register(name)}
                                        aria-describedby={
                                            error && `${id}-${name}-error`
                                        }
                                        aria-invalid={error !== undefined}
                                        aria-required
                                        autoComplete={autoComplete}
                                        defaultValue={defaultValues?.[name]}
                                        id={`${id}-${name}`}
                                    />
                                    <FieldError id={`${id}-${name}-error`}>
                                        {error}
                                    </FieldError>
                                </Field>
                            );
                        })}
                        <Field
                            data-invalid={emailError !== undefined}
                            width="wide"
                        >
                            <FieldLabel>
                                {wholeEmailWord('E-mailadres')}
                                <span aria-hidden> *</span>
                            </FieldLabel>
                            <Input
                                {...form.register('email')}
                                aria-describedby={
                                    emailError && `${id}-email-error`
                                }
                                aria-invalid={emailError !== undefined}
                                aria-required
                                autoCapitalize="none"
                                autoComplete="email"
                                defaultValue={defaultValues?.email}
                                id={`${id}-email`}
                                inputMode="email"
                                spellCheck={false}
                                type="text"
                            />
                            <FieldError id={`${id}-email-error`}>
                                {emailError}
                            </FieldError>
                        </Field>
                        {account.hasPassword && (
                            <PasswordField
                                {...form.register('currentPassword')}
                                autoComplete="current-password"
                                error={errors.currentPassword?.message}
                                hint={wholeEmailWord(
                                    'Alleen nodig als je je e-mailadres wijzigt.',
                                )}
                                id={`${id}-password`}
                                isOptional
                                label="Huidig wachtwoord"
                            />
                        )}
                    </FieldGroup>
                </AccountPart>
                <AccountPart>
                    <div>
                        <PartTitle>Standaardadres</PartTitle>
                        <p className={PART_TEXT}>
                            Wordt vooraf ingevuld bij het afrekenen. Je mag dit
                            ook leeg laten.
                        </p>
                    </div>
                    <FieldGroup>
                        <AddressFields
                            hasSearch={hasSearch}
                            names={ADDRESS_NAMES}
                        />
                    </FieldGroup>
                </AccountPart>
                <SaveRow>
                    <Button
                        aria-disabled={isSubmitting}
                        type="submit"
                        variant="dark"
                    >
                        Wijzigingen opslaan
                    </Button>
                </SaveRow>
            </form>
        </FormProvider>
    );
}
