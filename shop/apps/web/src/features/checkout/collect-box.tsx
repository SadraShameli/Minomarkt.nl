'use client';

import { Controller, useFormContext } from 'react-hook-form';

import { CheckoutField } from '~/components/problem-text/checkout';
import { Checkbox } from '~/components/ui/checkbox';
import {
    Field,
    FieldContent,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';

import { faultId, fieldId } from './field-id';
import type { CheckoutEntry } from './schema';

const ID = fieldId(CheckoutField.PickupConfirmed);
const FAULT_ID = faultId(CheckoutField.PickupConfirmed);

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
                        className="mt-space-24"
                        data-invalid={fault !== undefined}
                        orientation="horizontal"
                    >
                        <Checkbox
                            aria-describedby={fault && FAULT_ID}
                            aria-invalid={fault !== undefined}
                            aria-required
                            checked={value}
                            id={ID}
                            onBlur={onBlur}
                            onCheckedChange={(isChecked) =>
                                onChange(isChecked)
                            }
                        />
                        <FieldContent>
                            <FieldLabel htmlFor={ID}>
                                <span>
                                    Ik begrijp dat ik mijn bestelling zelf moet
                                    ophalen. Wij bezorgen niet. Door je
                                    bestelling te plaatsen ga je akkoord met
                                    ons{' '}
                                    <a
                                        className="font-bold link-line-always"
                                        href={privacyUrl}
                                        rel="noopener"
                                        target="_blank"
                                    >
                                        privacybeleid
                                    </a>
                                    .
                                </span>
                            </FieldLabel>
                            <FieldError id={FAULT_ID}>{fault}</FieldError>
                        </FieldContent>
                    </Field>
                );
            }}
        />
    );
}
