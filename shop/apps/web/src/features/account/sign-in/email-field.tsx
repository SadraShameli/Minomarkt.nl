import type { ComponentProps } from 'react';

import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

interface EmailInputProps extends ComponentProps<typeof Input> {
    readonly error: string | undefined;
    readonly id: string;
}

export function EmailInput({ error, id, ...input }: EmailInputProps) {
    return (
        <Field data-invalid={error !== undefined} width="wide">
            <FieldLabel htmlFor={id}>
                E-mailadres <span aria-hidden>*</span>
            </FieldLabel>
            <Input
                aria-describedby={error && `${id}-error`}
                aria-invalid={error !== undefined}
                aria-required
                autoCapitalize="none"
                autoComplete="username"
                id={id}
                inputMode="email"
                spellCheck={false}
                type="text"
                {...input}
            />
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}
