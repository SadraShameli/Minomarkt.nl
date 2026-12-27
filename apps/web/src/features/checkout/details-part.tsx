'use client';

import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';

import { FormTextField } from '~/components/form-fields';
import { CheckoutField } from '~/components/problem-text/checkout';
import { FieldGroup } from '~/components/ui/field';

import { CheckoutSection } from './checkout-parts';
import type { DetailsSaver } from './draft';
import { SavedAddresses } from './saved-addresses';
import { type CheckoutEntry, fieldId } from './schema';
import type { Collector, SavedAddress } from './start-contact';
import { CheckoutPart } from './steps-done';

type TypedField = 'email' | 'firstName' | 'lastName' | 'phone';

interface DetailsPartProps {
    readonly accountEmail: string | null;
    readonly addresses: readonly SavedAddress[];
    readonly className?: string;
    readonly saver: Pick<DetailsSaver, 'choose' | 'saveNow' | 'type'>;
    readonly waysToConfirm: ConfirmationWays;
}

interface DetailFieldProps extends Omit<
    ComponentProps<typeof FormTextField>,
    'error'
> {
    readonly field: TypedField;
    readonly onLeave: () => void;
    readonly onType: (value: string) => void;
}

function DetailField({ field, onLeave, onType, ...input }: DetailFieldProps) {
    const { control, register } = useFormContext<CheckoutEntry>();
    const { errors } = useFormState({ control, name: field });

    return (
        <FormTextField
            {...register(field, {
                onBlur: onLeave,
                onChange: ({ target }: { target: HTMLInputElement }) =>
                    onType(target.value),
            })}
            {...input}
            error={errors[field]?.message}
            id={fieldId(field)}
        />
    );
}

export function DetailsPart({
    accountEmail,
    addresses,
    className,
    saver,
    waysToConfirm,
}: DetailsPartProps) {
    const t = useTranslations('checkout.details');
    const common = useTranslations('common');
    const { control, setValue } = useFormContext<CheckoutEntry>();
    const [firstName, lastName, phone] = useWatch({
        control,
        name: ['firstName', 'lastName', 'phone'],
    });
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
            title={t('title')}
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
                    isRequired
                    label={t('firstName')}
                    onLeave={save}
                    onType={(value) => saver.type({ firstName: value })}
                />
                <DetailField
                    autoComplete="family-name"
                    field={CheckoutField.LastName}
                    label={t('lastName')}
                    onLeave={save}
                    onType={(value) => saver.type({ lastName: value })}
                />
                <DetailField
                    autoComplete="tel"
                    dir="ltr"
                    field={CheckoutField.Phone}
                    isRequired
                    label={common('contact.phone')}
                    onLeave={save}
                    onType={(value) => saver.type({ phone: value })}
                    type="tel"
                />
                {accountEmail === null ? (
                    <DetailField
                        autoCapitalize="none"
                        autoComplete="email"
                        dir="ltr"
                        field={CheckoutField.Email}
                        label={common('email')}
                        onLeave={save}
                        onType={(value) => saver.type({ email: value })}
                        type="email"
                    />
                ) : (
                    <p className="col-span-full wrap-anywhere">
                        {t.rich(
                            waysToConfirm.confirmsByMail
                                ? 'confirmation'
                                : 'news',
                            {
                                email: accountEmail,
                                strong: (words) => (
                                    <strong className="font-bold" dir="ltr">
                                        {words}
                                    </strong>
                                ),
                            },
                        )}
                    </p>
                )}
            </FieldGroup>
        </CheckoutSection>
    );
}
