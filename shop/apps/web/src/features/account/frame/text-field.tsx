import type { ComponentProps } from 'react';

import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

interface TextFieldProps extends ComponentProps<typeof Input> {
    readonly error: string | undefined;
    readonly id: string;
    readonly isWide?: boolean;
    readonly label: string;
    readonly note?: string;
}

export function TextField({
    error,
    id,
    isWide = false,
    label,
    note,
    required = false,
    ...input
}: TextFieldProps) {
    const describedBy = [note, error && `${id}-error`]
        .filter(Boolean)
        .join(' ');

    return (
        <Field
            data-invalid={error !== undefined}
            width={isWide ? 'wide' : 'half'}
        >
            <FieldLabel htmlFor={id}>
                {label}
                {required && <span aria-hidden> *</span>}
            </FieldLabel>
            <Input
                aria-describedby={describedBy || undefined}
                aria-invalid={error !== undefined}
                aria-required={required || undefined}
                id={id}
                {...input}
            />
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}
