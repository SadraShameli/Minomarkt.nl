'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { Account } from '@minomarkt/shared/shapes/account';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useId } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { MessageType, showMessage } from '~/components/messages';
import { wholeEmailWord } from '~/components/page/title-measure';
import { Button } from '~/components/ui/button';
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { answerInTime } from '~/lib/answer-in-time';

import {
    AccountPart,
    PART_TEXT,
    PARTS,
    PartTitle,
    SaveRow,
} from '../account-part';
import { AddressFields } from '../addresses/address-fields';
import { AddressResult, OTHER_CUSTOMER } from '../addresses/answers';
import { keepDraft, takeDraft } from '../form-draft';
import { accountAddress, AccountSection } from '../frame/sections';
import { PasswordField } from '../sign-in/password-field';
import { type DetailsFaults, submitDetails } from './actions';
import { showFault } from './follow-refusal';
import {
    ADDRESS_NAMES,
    checkedDetails,
    DetailsDraft,
    type DetailsEntry,
    detailsOf,
    NAME_LABELS,
} from './schema';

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

function savedText(newEmail: string): string {
    return `Je gegevens zijn opgeslagen. Klik op de link in de ${wholeEmailWord('e-mail')} aan ${newEmail} om je nieuwe ${wholeEmailWord('e-mailadres')} te bevestigen. Tot die tijd blijft je oude adres gelden.`;
}

interface DetailsFormProps {
    readonly account: Account;
    readonly address: MedusaAddress | null;
}

export function DetailsForm({ account, address }: DetailsFormProps) {
    const id = useId();
    const router = useRouter();
    const stored = detailsOf(account, address);
    const form = useForm<DetailsEntry>({
        defaultValues: stored,
        resolver: zodResolver(checkedDetails(account)),
    });
    const { errors, isSubmitting } = form.formState;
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
        showMessage(
            newEmail === null
                ? {
                      kind: MessageType.Success,
                      text: 'Je gegevens zijn opgeslagen.',
                  }
                : {
                      kind: MessageType.Info,
                      stays: true,
                      text: savedText(newEmail),
                  },
        );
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
            case AddressResult.Done:
                confirm(answer.newEmail);
                break;
            case AddressResult.Faults:
                showFaults(answer.texts);
                break;
            case AddressResult.OtherCustomer:
                showFault(OTHER_CUSTOMER);
                router.refresh();
                break;
            case AddressResult.Refused:
                showFault(answer.text);
                break;
            case AddressResult.SignedOut:
                keepDraft(draftOwner, form.getValues());
                window.location.reload();
                break;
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
                                    <FieldLabel htmlFor={`${id}-${name}`}>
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
                                        id={`${id}-${name}`}
                                    />
                                    <FieldError id={`${id}-${name}-error`}>
                                        {error}
                                    </FieldError>
                                </Field>
                            );
                        })}
                        <Field
                            data-invalid={errors.email !== undefined}
                            width="wide"
                        >
                            <FieldLabel htmlFor={`${id}-email`}>
                                {wholeEmailWord('E-mailadres')}
                                <span aria-hidden> *</span>
                            </FieldLabel>
                            <Input
                                {...form.register('email')}
                                aria-describedby={
                                    errors.email && `${id}-email-error`
                                }
                                aria-invalid={errors.email !== undefined}
                                aria-required
                                autoCapitalize="none"
                                autoComplete="email"
                                id={`${id}-email`}
                                inputMode="email"
                                spellCheck={false}
                                type="text"
                            />
                            <FieldError id={`${id}-email-error`}>
                                {errors.email?.message}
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
                        <AddressFields names={ADDRESS_NAMES} />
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
