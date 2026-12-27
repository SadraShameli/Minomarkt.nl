'use client';

import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import { type ComponentProps, useEffect, useEffectEvent } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';

import { CheckoutField } from '~/components/problem-text/checkout';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';

import { CheckoutSection } from './checkout-parts';
import type { DetailsSaver } from './draft';
import { faultId, fieldId } from './field-id';
import { ReviewNotice } from './review-notice';
import { SavedAddresses } from './saved-addresses';
import { type CheckoutEntry, EmailEntry } from './schema';
import type { Collector, SavedAddress } from './start-contact';
import { CheckoutPart } from './steps-done';

const SMS_INSTEAD = 'Laat je dit leeg, dan krijg je een sms.';
const NO_MESSAGES =
    'Laat je dit leeg, dan krijg je geen berichten van ons. Bewaar dan na het bestellen de link naar je bestelling.';

type TypedField = 'email' | 'firstName' | 'lastName' | 'phone';

interface DetailsPartProps {
    readonly accountEmail: string | null;
    readonly addresses: readonly SavedAddress[];
    readonly className?: string;
    readonly mayAskReview: boolean;
    readonly saver: Pick<DetailsSaver, 'choose' | 'saveNow' | 'type'>;
    readonly waysToConfirm: ConfirmationWays;
}

function emailHint({ confirmsByMail, confirmsBySms }: ConfirmationWays): string {
    const purpose = confirmsByMail
        ? 'Voor je bevestiging.'
        : 'Voor berichten over je bestelling.';
    return `${purpose} ${confirmsBySms ? SMS_INSTEAD : NO_MESSAGES}`;
}

interface DetailFieldProps extends ComponentProps<typeof Input> {
    readonly field: TypedField;
    readonly hint?: string;
    readonly label: string;
    readonly onLeave: () => void;
    readonly onType: (value: string) => void;
}

function DetailField({
    field,
    hint,
    label,
    onLeave,
    onType,
    required = false,
    ...input
}: DetailFieldProps) {
    const { control, register } = useFormContext<CheckoutEntry>();
    const { errors } = useFormState({ control, name: field });
    const id = fieldId(field);
    const hintId = `${id}-uitleg`;
    const fault = errors[field]?.message;
    const describedBy = [hint && hintId, fault && faultId(field)]
        .filter(Boolean)
        .join(' ');

    return (
        <Field data-invalid={fault !== undefined}>
            <FieldLabel>
                {label}
                {required && <span aria-hidden> *</span>}
            </FieldLabel>
            <Input
                {...register(field, {
                    onBlur: onLeave,
                    onChange: ({ target }: { target: HTMLInputElement }) =>
                        onType(target.value),
                })}
                {...input}
                aria-describedby={describedBy || undefined}
                aria-invalid={fault !== undefined}
                aria-required={required}
                id={id}
            />
            {hint && (
                <FieldDescription id={hintId}>{hint}</FieldDescription>
            )}
            <FieldError id={faultId(field)}>{fault}</FieldError>
        </Field>
    );
}

export function DetailsPart({
    accountEmail,
    addresses,
    className,
    mayAskReview,
    saver,
    waysToConfirm,
}: DetailsPartProps) {
    const { control, setValue } = useFormContext<CheckoutEntry>();
    const [email, firstName, lastName, phone, isReviewRefused] = useWatch({
        control,
        name: ['email', 'firstName', 'lastName', 'phone', 'reviewRefused'],
    });
    const address = accountEmail ?? email.trim();
    const showsReviewNotice =
        mayAskReview &&
        address !== '' &&
        EmailEntry.safeParse(address).success;

    const noteReviewNotice = useEffectEvent(() => {
        saver.choose({ reviewNoticeShown: true });
    });

    useEffect(() => {
        if (showsReviewNotice) {
            noteReviewNotice();
        }
    }, [showsReviewNotice]);

    const save = () => {
        void saver.saveNow();
    };

    function fillIn(collector: Collector): void {
        for (const field of ['firstName', 'lastName', 'phone'] as const) {
            setValue(field, collector[field], {
                shouldDirty: true,
                shouldValidate: collector[field] !== '',
            });
        }
        saver.choose(collector);
    }

    return (
        <CheckoutSection
            className={className}
            part={CheckoutPart.Details}
            title="Klantgegevens"
        >
            {addresses.length > 0 && (
                <SavedAddresses
                    addresses={addresses}
                    filledIn={{ firstName, lastName, phone }}
                    onChoose={fillIn}
                />
            )}
            <FieldGroup className="gap-3.5 desktop:gap-5">
                <DetailField
                    autoComplete="given-name"
                    field={CheckoutField.FirstName}
                    label="Voornaam"
                    onLeave={save}
                    onType={(value) => saver.type({ firstName: value })}
                    required
                />
                <DetailField
                    autoComplete="family-name"
                    field={CheckoutField.LastName}
                    label="Achternaam"
                    onLeave={save}
                    onType={(value) => saver.type({ lastName: value })}
                />
                <DetailField
                    autoComplete="tel"
                    field={CheckoutField.Phone}
                    label="Telefoon"
                    onLeave={save}
                    onType={(value) => saver.type({ phone: value })}
                    required
                    type="tel"
                />
                {accountEmail === null ? (
                    <DetailField
                        autoCapitalize="none"
                        autoComplete="email"
                        field={CheckoutField.Email}
                        hint={emailHint(waysToConfirm)}
                        label="E-mailadres"
                        onLeave={save}
                        onType={(value) => saver.type({ email: value })}
                        type="email"
                    />
                ) : (
                    <p className="col-span-full wrap-anywhere">
                        {waysToConfirm.confirmsByMail
                            ? 'Je bevestiging gaat naar'
                            : 'Berichten over je bestelling gaan naar'}{' '}
                        <strong className="font-bold">{accountEmail}</strong>.
                    </p>
                )}
                {showsReviewNotice && (
                    <ReviewNotice
                        isRefused={isReviewRefused}
                        onRefuse={(isRefused) => {
                            setValue('reviewRefused', isRefused);
                            saver.choose({ reviewRefused: isRefused });
                        }}
                    />
                )}
            </FieldGroup>
        </CheckoutSection>
    );
}
