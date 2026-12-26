'use client';

import { type ComponentProps, useState } from 'react';

import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';

interface PasswordFieldProps extends ComponentProps<typeof InputGroupInput> {
    readonly error: string | undefined;
    readonly id: string;
    readonly label: string;
}

export function PasswordField({
    error,
    id,
    label,
    ...input
}: PasswordFieldProps) {
    const [isShown, setIsShown] = useState(false);

    return (
        <Field data-invalid={error !== undefined} width="wide">
            <FieldLabel htmlFor={id}>
                {label} <span aria-hidden>*</span>
            </FieldLabel>
            <InputGroup>
                <InputGroupInput
                    aria-describedby={error && `${id}-error`}
                    aria-invalid={error !== undefined}
                    aria-required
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
            <FieldError id={`${id}-error`}>{error}</FieldError>
        </Field>
    );
}
