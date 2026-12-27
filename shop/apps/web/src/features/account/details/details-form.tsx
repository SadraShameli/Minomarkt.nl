'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useEffectEvent, useId } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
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
import {
    AddressResult,
    OTHER_CUSTOMER,
} from '~/features/account/addresses/answers';
import { keepDraft, takeDraft } from '~/features/account/form-draft';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { PasswordField } from '~/features/account/sign-in/password-field';
import { answerInTime } from '~/lib/answer-in-time';

import { type DetailsFaults, submitDetails } from './actions';
import { showFault } from './follow-refusal';
import { savedMessage } from './saved-text';
import {
    ADDRESS_NAMES,
    checkedDetails,
    DetailsDraft,
    type DetailsEntry,
    detailsOf,
    NAME_LABELS,
} from './schema';
import { detailsWithoutScripts } from './without-scripts';

const NAMES = [
    { autoComplete: 'given-name', name: 'firstName', width: 'half' },
    { autoComplete: 'family-name', name: 'lastName', width: 'half' },
    { autoComplete: 'nickname', name: 'displayName', width: 'wide' },
] as const;

const IN_ORDER = [
    'firstName',
    'lastName',
    'displayName',
    'email',
    'currentPassword',
    ...ADDRESS_NAMES,
] as const;

interface DetailsFormProps {
    readonly account: Account;
    readonly address: MedusaAddress | null;
    readonly hasSearch: boolean;
}

export function DetailsForm({ account, address, hasSearch }: DetailsFormProps) {
    const id = useId();
    const router = useRouter();
    const [earlier, action] = useActionState(detailsWithoutScripts, null);
    const stored = detailsOf(account, address);
    const form = useForm<DetailsEntry>({
        defaultValues: earlier?.entry ?? stored,
        resolver: zodResolver(checkedDetails(account)),
    });
    const { defaultValues, errors, isSubmitted, isSubmitting } = form.formState;
    const earlierFaults: DetailsFaults = isSubmitted
        ? {}
        : (earlier?.texts ?? {});
    const emailError = errors.email?.message ?? earlierFaults.email;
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

    function showFaults(texts: DetailsFaults): void {
        for (const name of IN_ORDER.toReversed()) {
            const message = texts[name];
            if (message !== undefined) {
                form.setError(name, { message }, { shouldFocus: true });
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
            return;
        }
        switch (answer.result) {
            case AddressResult.Done: {
                confirm(answer.newEmail);
                break;
            }
            case AddressResult.Faults: {
                showFaults(answer.texts);
                break;
            }
            case AddressResult.OtherCustomer: {
                showFault(OTHER_CUSTOMER);
                router.refresh();
                break;
            }
            case AddressResult.Refused: {
                showFault(answer.text);
                break;
            }
            case AddressResult.SignedOut: {
                keepDraft(draftOwner, form.getValues());
                window.location.reload();
                break;
            }
        }
    }

    return (
        <FormProvider {...form}>
            <form
                action={action}
                aria-busy={isSubmitting}
                className={PARTS}
                noValidate
                onSubmit={(event) => {
                    if (isSubmitting) {
                        event.preventDefault();
                        return;
                    }
                    void form.handleSubmit(save)(event);
                }}
            >
                <input name="owner" type="hidden" value={account.customerId} />
                <AccountPart>
                    <div>
                        <PartTitle>Account</PartTitle>
                        <p className={PART_TEXT}>
                            Werk je naam en {wholeEmailWord('e-mailadres')} bij.
                        </p>
                    </div>
                    <FieldGroup>
                        {NAMES.map(({ autoComplete, name, width }) => {
                            const error =
                                errors[name]?.message ?? earlierFaults[name];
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
                                error={
                                    errors.currentPassword?.message ??
                                    earlierFaults.currentPassword
                                }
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
                            faults={earlierFaults}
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
