'use client';

import { type ComponentProps, useState } from 'react';

import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';

interface PasswordFieldProps extends ComponentProps<typeof InputGroupInput> {
    readonly error: string | undefined;
    readonly hint?: string;
    readonly id: string;
    readonly isOptional?: boolean;
    readonly label: string;
}

export function PasswordField({
    error,
    hint,
    id,
    isOptional = false,
    label,
    ...input
}: PasswordFieldProps) {
    const [isShown, setIsShown] = useState(false);
    const describedBy = [
        ...(hint ? [`${id}-hint`] : []),
        ...(error ? [`${id}-error`] : []),
    ].join(' ');

    return (
        <Field data-invalid={error !== undefined} width="wide">
            <FieldLabel htmlFor={id}>
                {label}
                {!isOptional && <span aria-hidden> *</span>}
            </FieldLabel>
            <InputGroup>
                <InputGroupInput
                    aria-describedby={describedBy || undefined}
                    aria-invalid={error !== undefined}
                    aria-required={!isOptional}
                    autoCapitalize="none"
                    id={id}
                    spellCheck={false}
                    type={isShown ? 'text' : 'password'}
                    {...input}
                />
                <InputGroupAddon align="inline-end" className="noscript:hidden">
                    <InputGroupButton onClick={() => setIsShown(!isShown)}>
                        {isShown ? 'Verberg' : 'Toon'}
                        <span className="sr-only">
                            {label.toLowerCase()}
                        </span>
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
            {hint && (
                <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>
            )}
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}
