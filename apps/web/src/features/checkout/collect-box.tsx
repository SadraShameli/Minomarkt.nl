'use client';

import { useTranslations } from 'next-intl';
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
const LABEL_ID = `${ID}-label`;

export function CollectBox({ privacyUrl }: { readonly privacyUrl: string }) {
    const t = useTranslations('checkout');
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
                            aria-labelledby={LABEL_ID}
                            aria-required
                            checked={value}
                            id={ID}
                            onBlur={onBlur}
                            onCheckedChange={(isChecked) => onChange(isChecked)}
                        />
                        <FieldContent>
                            <FieldLabel>
                                <span id={LABEL_ID}>
                                    {t.rich('collect', {
                                        link: (words) => (
                                            <PlainLink
                                                className="link-line-always font-bold"
                                                href={privacyUrl}
                                                rel="noopener"
                                                target="_blank"
                                            >
                                                {words}
                                            </PlainLink>
                                        ),
                                    })}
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
