'use client';

import { Controller, useFormContext } from 'react-hook-form';

import { PlainLink } from '~/components/page/plain-link';
import { CheckoutField } from '~/components/problem-text/checkout';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldContent,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';

import { type CheckoutEntry, fieldId } from './schema';

const ID = fieldId(CheckoutField.PickupConfirmed);

export function CollectBox({ privacyUrl }: { readonly privacyUrl: string }) {
    const { control } = useFormContext<CheckoutEntry>();

    return (
        <Controller
            control={control}
            name="pickupConfirmed"
            render={({ field: { onBlur, onChange, value }, fieldState }) => {
                const fault = fieldState.error?.message;
                return (
                    <Field
                        className="mt-space-20-24"
                        invalid={fault !== undefined}
                        orientation="horizontal"
                    >
                        <Checkbox
                            aria-required
                            checked={value}
                            id={ID}
                            onBlur={onBlur}
                            onCheckedChange={(isChecked) => onChange(isChecked)}
                        />
                        <FieldContent>
                            <FieldLabel>
                                <span>
                                    Ik begrijp dat ik mijn bestelling zelf moet
                                    ophalen. Wij bezorgen niet. Door je
                                    bestelling te plaatsen ga je akkoord met ons{' '}
                                    <PlainLink
                                        className="link-line-always font-bold"
                                        href={privacyUrl}
                                        rel="noopener"
                                        target="_blank"
                                    >
                                        privacybeleid
                                    </PlainLink>
                                    .
                                </span>
                            </FieldLabel>
                            <FieldError>{fault}</FieldError>
                        </FieldContent>
                    </Field>
                );
            }}
        />
    );
}
