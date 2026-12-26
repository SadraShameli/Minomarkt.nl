'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type Id, LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { Controller, FormProvider, useForm } from 'react-hook-form';

import { Icon, IconName } from '~/components/icons';
import { showMessage } from '~/components/messages';
import { GENERAL_FAULT } from '~/components/problem-text/general';
import { Button } from '~/components/ui/button';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldActions,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { answerInTime } from '~/lib/answer-in-time';

import { ANOTHER_CUSTOMER_TEXT, isAnotherCustomer } from '../form-answer';
import { signInAgain, takeDraft } from '../form-draft';
import { AccountPart, PART_TITLE } from '../frame/account-part';
import { TextField } from '../frame/text-field';
import { submitAddress } from './actions';
import { AddressFields } from './address-fields';
import { formAddress } from './address-place';
import {
    AddressEntry,
    AddressLabel,
    EMPTY_ADDRESS,
    entryOfAddress,
} from './schema';

const NAMES = [
    { autoComplete: 'off', isWide: true, name: 'label' },
    { autoComplete: 'given-name', isWide: false, name: 'firstName' },
    { autoComplete: 'family-name', isWide: false, name: 'lastName' },
] as const;

interface AddressFormProps {
    readonly address: MedusaAddress | null;
    readonly customerId: Id;
    readonly onClose: () => void;
    readonly onSaved: () => void;
}

export function AddressForm({
    address,
    customerId,
    onClose,
    onSaved,
}: AddressFormProps) {
    const id = useId();
    const title = useRef<HTMLHeadingElement>(null);
    const addressId = address?.id ?? null;
    const place = formAddress({ addressId });
    const form = useForm<AddressEntry>({
        defaultValues: address ? entryOfAddress(address) : EMPTY_ADDRESS,
        resolver: zodResolver(AddressEntry),
    });
    const { control, formState, getValues, handleSubmit, register, reset } =
        form;
    const { errors, isSubmitting } = formState;

    const start = useEffectEvent((): void => {
        title.current?.focus();
        const kept = AddressEntry.partial().safeParse(
            takeDraft({ address: place, customerId }) ?? {},
        );
        if (kept.success) {
            reset({ ...getValues(), ...kept.data }, { keepDefaultValues: true });
        }
    });

    useEffect(() => {
        start();
    }, []);

    const save = async (entry: AddressEntry): Promise<void> => {
        const answer = await answerInTime(() =>
            submitAddress({ addressId, customerId, entry }),
        );
        if (typeof answer === 'string') {
            showMessage({ kind: 'error', source: 'form', text: answer });
        } else if (isAnotherCustomer(answer)) {
            showMessage({
                kind: 'error',
                source: 'form',
                text: ANOTHER_CUSTOMER_TEXT,
            });
        } else if (!isProblem(answer)) {
            onSaved();
        } else if (answer.code === ProblemCode.NotAllowed) {
            signInAgain(customerId, place, entry);
        } else {
            showMessage({ kind: 'error', source: 'form', text: GENERAL_FAULT });
        }
    };

    return (
        <AccountPart
            heading={
                <>
                    <Button
                        className="mb-1 [--arrow-shift:-0.25em] desktop:mb-2"
                        onClick={onClose}
                        size="link"
                        variant="link"
                    >
                        <Icon name={IconName.Back} />
                        <span className="link-line">Terug naar adressen</span>
                    </Button>
                    <h2 className={PART_TITLE} ref={title} tabIndex={-1}>
                        {address ? 'Adres bewerken' : 'Nieuw adres'}
                    </h2>
                </>
            }
        >
            <FormProvider {...form}>
                <form
                    aria-busy={isSubmitting}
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
                    <FieldGroup>
                        {NAMES.map(({ autoComplete, isWide, name }) => (
                            <TextField
                                {...register(name)}
                                autoComplete={autoComplete}
                                error={errors[name]?.message}
                                id={`${id}-${name}`}
                                isWide={isWide}
                                key={name}
                                label={AddressLabel[name]}
                                maxLength={LONGEST_NAME}
                            />
                        ))}
                        <AddressFields id={id} isNeeded />
                        <Controller
                            control={control}
                            name="isDefault"
                            render={({
                                field: { onChange, value, ...field },
                            }) => (
                                <Field orientation="horizontal" width="wide">
                                    <Checkbox
                                        {...field}
                                        checked={value}
                                        id={`${id}-default`}
                                        onCheckedChange={onChange}
                                    />
                                    <FieldLabel htmlFor={`${id}-default`}>
                                        {AddressLabel.isDefault}
                                    </FieldLabel>
                                </Field>
                            )}
                        />
                        <FieldActions>
                            <Button
                                onClick={onClose}
                                size="link"
                                variant="link"
                            >
                                <span className="link-line">Annuleren</span>
                            </Button>
                            <Button
                                aria-disabled={isSubmitting}
                                type="submit"
                                variant="dark"
                            >
                                {address
                                    ? 'Wijzigingen opslaan'
                                    : 'Adres opslaan'}
                            </Button>
                        </FieldActions>
                    </FieldGroup>
                </form>
            </FormProvider>
        </AccountPart>
    );
}
