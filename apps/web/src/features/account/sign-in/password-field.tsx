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
    readonly isOptional?: boolean;
    readonly label: string;
}

export function PasswordField({
    error,
    hint,
    isOptional = false,
    label,
    ...input
}: PasswordFieldProps) {
    const [isShown, setIsShown] = useState(false);

    return (
        <Field invalid={error !== undefined} width="wide">
            <FieldLabel>
                {label}
                {!isOptional && <span aria-hidden> *</span>}
            </FieldLabel>
            <InputGroup>
                <InputGroupInput
                    aria-required={!isOptional}
                    autoCapitalize="none"
                    spellCheck={false}
                    type={isShown ? 'text' : 'password'}
                    {...input}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupButton onClick={() => setIsShown(!isShown)}>
                        {isShown ? 'Verberg' : 'Toon'}
                        <span className="sr-only">{label.toLowerCase()}</span>
                    </InputGroupButton>
                </InputGroupAddon>
            </InputGroup>
            {hint && <FieldDescription>{hint}</FieldDescription>}
            <FieldError>{error}</FieldError>
        </Field>
    );
}
