import type { ComponentProps } from 'react';

import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';

interface EmailInputProps extends ComponentProps<typeof Input> {
    readonly error: string | undefined;
}

export function EmailInput({ error, ...input }: EmailInputProps) {
    return (
        <Field invalid={error !== undefined} width="wide">
            <FieldLabel>
                E-mailadres <span aria-hidden>*</span>
            </FieldLabel>
            <Input
                aria-required
                autoCapitalize="none"
                autoComplete="username"
                inputMode="email"
                spellCheck={false}
                type="text"
                {...input}
            />
            <FieldError>{error}</FieldError>
        </Field>
    );
}
