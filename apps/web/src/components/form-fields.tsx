'use client';

import { type ComponentProps, type ReactNode, useState } from 'react';

import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { cn } from '~/lib/utils';

interface FieldTexts {
    readonly error: string | null | undefined;
    readonly errorProps?: ComponentProps<typeof FieldError>;
    readonly hint?: ReactNode;
    readonly isRequired?: boolean;
    readonly label: ReactNode;
    readonly note?: ReactNode;
    readonly width?: ComponentProps<typeof Field>['width'];
}

interface FormFieldProps extends FieldTexts {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isLabelHidden?: boolean;
}

type ControlProps = Omit<ComponentProps<typeof Input>, keyof FieldTexts>;

interface FormTextFieldProps extends ControlProps, FieldTexts {}

interface FormEmailFieldProps extends Omit<FormTextFieldProps, 'label'> {
    readonly label?: ReactNode;
}

interface FormPasswordFieldProps extends FormTextFieldProps {
    readonly label: string;
}

export function FormField({
    children,
    className,
    error,
    errorProps,
    hint,
    isLabelHidden = false,
    isRequired = false,
    label,
    note,
    width,
}: FormFieldProps) {
    return (
        <Field
            className={className}
            invalid={typeof error === 'string'}
            width={width}
        >
            <FieldLabel className={cn(isLabelHidden && 'sr-only')}>
                {label}
                {isRequired && <span aria-hidden> *</span>}
            </FieldLabel>
            {children}
            {hint && <FieldDescription>{hint}</FieldDescription>}
            <FieldError {...errorProps}>{error}</FieldError>
            {note}
        </Field>
    );
}

export function FormTextField({
    error,
    errorProps,
    hint,
    isRequired = false,
    label,
    note,
    width,
    ...input
}: FormTextFieldProps) {
    return (
        <FormField
            error={error}
            errorProps={errorProps}
            hint={hint}
            isRequired={isRequired}
            label={label}
            note={note}
            width={width}
        >
            <Input aria-required={isRequired} {...input} />
        </FormField>
    );
}

export function FormEmailField({
    label = 'E-mailadres',
    ...field
}: FormEmailFieldProps) {
    return (
        <FormTextField
            autoCapitalize="none"
            inputMode="email"
            isRequired
            label={label}
            spellCheck={false}
            type="text"
            width="wide"
            {...field}
        />
    );
}

export function FormPasswordField({
    error,
    errorProps,
    hint,
    isRequired = false,
    label,
    note,
    width = 'wide',
    ...input
}: FormPasswordFieldProps) {
    const [isShown, setIsShown] = useState(false);

    return (
        <FormField
            error={error}
            errorProps={errorProps}
            hint={hint}
            isRequired={isRequired}
            label={label}
            note={note}
            width={width}
        >
            <InputGroup>
                <InputGroupInput
                    aria-required={isRequired}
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
        </FormField>
    );
}
