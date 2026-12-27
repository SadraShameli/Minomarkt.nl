'use client';

import type { RequestField as FieldContent } from '@minomarkt/shared/shapes/requests';
import { RequestFieldKind } from '@minomarkt/shared/values/requests';
import dynamic from 'next/dynamic';
import { type RefCallback, Suspense } from 'react';

import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';
import { cn } from '~/lib/utils';

const DateField = dynamic(async () => (await import('./date-field')).DateField);

const LONGEST_LINE = 200;

const INPUTS = {
    [RequestFieldKind.Email]: { inputMode: 'email', type: 'email' },
    [RequestFieldKind.Number]: { inputMode: 'numeric', type: 'text' },
    [RequestFieldKind.Phone]: { inputMode: 'tel', type: 'tel' },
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
    const {
        autofill,
        hint,
        kind,
        label,
        labelHidden,
        longest,
        name,
        required,
    } = field;
    const shared = {
        'aria-describedby': error && `${id}-error`,
        'aria-invalid': error !== undefined,
        'aria-required': required,
        autoComplete: autofill ?? undefined,
        autoFocus: hasFocus,
        id,
        name,
        onBlur,
        placeholder: hint || undefined,
        ref: fieldRef,
        value,
    };

    return (
        <Field data-invalid={error !== undefined} width={WIDTHS[kind]}>
            <FieldLabel className={cn(labelHidden && 'sr-only')}>
                {label}
                {required && <span aria-hidden> *</span>}
            </FieldLabel>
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
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}
