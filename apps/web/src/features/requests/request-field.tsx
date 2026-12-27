'use client';

import type { RequestField as FieldSettings } from '@minomarkt/shared/newsletter-field';
import { RequestFieldKind } from '@minomarkt/shared/values/requests';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { type RefCallback, Suspense } from 'react';

import { FormField } from '~/components/form-fields';
import { askedAgain } from '~/components/late-part';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import type { Translator } from '~/lib/i18n/translator';
import { cn } from '~/lib/utils';

import type { FieldName } from './texts';

const DateField = dynamic(
    askedAgain(async () => (await import('./date-field')).DateField),
);

const LONGEST_LINE = 200;

const FROM_LEFT_TO_RIGHT = { dir: 'ltr' } as const;

const INPUTS = {
    [RequestFieldKind.Email]: {
        ...FROM_LEFT_TO_RIGHT,
        inputMode: 'email',
        type: 'email',
    },
    [RequestFieldKind.Number]: { inputMode: 'numeric', type: 'text' },
    [RequestFieldKind.Phone]: {
        ...FROM_LEFT_TO_RIGHT,
        inputMode: 'tel',
        type: 'tel',
    },
    [RequestFieldKind.Text]: { inputMode: 'text', type: 'text' },
} as const;

const WIDTHS: Readonly<Record<RequestFieldKind, 'half' | 'paired' | 'wide'>> = {
    [RequestFieldKind.Date]: 'paired',
    [RequestFieldKind.Email]: 'half',
    [RequestFieldKind.Number]: 'paired',
    [RequestFieldKind.Phone]: 'half',
    [RequestFieldKind.Text]: 'half',
    [RequestFieldKind.Textarea]: 'wide',
};

interface FieldContent extends FieldSettings {
    readonly name: FieldName;
}

type HintedName = 'date' | 'email' | 'wishes';

function hasHint(name: FieldName): name is HintedName {
    return name === 'date' || name === 'email' || name === 'wishes';
}

function hintOf(
    { hint, name }: FieldContent,
    t: Translator<'requests'>,
): string | undefined {
    return hint !== '' && hasHint(name) ? t(`hints.${name}`) : undefined;
}

interface RequestFieldProps {
    readonly error: string | undefined;
    readonly field: FieldContent;
    readonly fieldRef: RefCallback<HTMLElement>;
    readonly hasFocus: boolean;
    readonly id: string;
    readonly onBlur: () => void;
    readonly onChange: (typed: string) => void;
    readonly value: string;
}

export function RequestField({
    error,
    field,
    fieldRef,
    hasFocus,
    id,
    onBlur,
    onChange,
    value,
}: RequestFieldProps) {
    const t = useTranslations('requests');
    const { autofill, kind, labelHidden, longest, name, required } = field;
    const label = t(`fields.${name}`);
    const shared = {
        'aria-describedby': error && `${id}-error`,
        'aria-invalid': error !== undefined,
        'aria-required': required,
        autoComplete: autofill ?? undefined,
        autoFocus: hasFocus,
        id,
        name,
        onBlur,
        placeholder: hintOf(field, t),
        ref: fieldRef,
        value,
    };

    return (
        <FormField
            error={error}
            errorProps={{ id: `${id}-error` }}
            isLabelHidden={labelHidden}
            isRequired={required}
            label={label}
            width={WIDTHS[kind]}
        >
            {kind === RequestFieldKind.Textarea && (
                <Textarea
                    {...shared}
                    className={cn(
                        !required &&
                            'min-h-[calc(3lh+2*var(--spacing-space-14-16)+4px)]',
                    )}
                    maxLength={longest ?? undefined}
                    onChange={(event) => {
                        onChange(event.target.value);
                    }}
                />
            )}
            {kind === RequestFieldKind.Date && (
                <Suspense>
                    <DateField {...shared} label={label} onChange={onChange} />
                </Suspense>
            )}
            {kind !== RequestFieldKind.Textarea &&
                kind !== RequestFieldKind.Date && (
                    <Input
                        {...shared}
                        {...INPUTS[kind]}
                        maxLength={
                            kind === RequestFieldKind.Email
                                ? undefined
                                : (longest ?? LONGEST_LINE)
                        }
                        onChange={(event) => {
                            onChange(event.target.value);
                        }}
                    />
                )}
        </FormField>
    );
}
