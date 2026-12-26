import { Input, Select, Switch, Text, Textarea } from '@medusajs/ui';
import { type ReactNode, useState } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { fromLocal, toLocal } from '../../lib/local-moment.ts';
import {
    CALM_WHEN_WRONG,
    type ControlProps,
    FieldFrame,
} from '../settings/field-frame.tsx';
import { fieldKeyOf } from './catalogue-client.ts';

const CENTS_IN_EURO = 100;

interface FieldProps {
    readonly name: string;
}

interface OwnTextProps {
    readonly hint?: string;
    readonly textName?: string;
}

interface TextFieldProps extends FieldProps, OwnTextProps {
    readonly longest?: number;
}

interface NumberFieldProps extends FieldProps, OwnTextProps {
    readonly isPrice?: boolean;
}

export interface FieldChoice {
    readonly label: string;
    readonly value: boolean | number | string | null;
}

export function useCatalogueField(
    name: string,
    { hint, textName = name }: OwnTextProps = {},
) {
    const { control } = useFormContext();
    const { field, fieldState } = useController({ control, name });
    const value: unknown = field.value;
    return {
        frame: {
            hint,
            isEmpty: value === '' || value === null || value === undefined,
            isWrong: fieldState.invalid,
            textKey: `catalogue:${fieldKeyOf(textName)}`,
        },
        onBlur: field.onBlur,
        onChange: field.onChange,
        ref: field.ref,
        value,
    };
}

export function CustomField({
    children,
    name,
}: FieldProps & {
    readonly children: (
        control: ControlProps,
        value: unknown,
        onChange: (value: unknown) => void,
    ) => ReactNode;
}) {
    const { frame, onChange, value } = useCatalogueField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => children(control, value, onChange)}
        </FieldFrame>
    );
}

export function TextField({ longest, name, ...texts }: TextFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(
        name,
        texts,
    );
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    maxLength={longest}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(target.value === '' ? null : target.value);
                    }}
                    ref={ref}
                    value={typeof value === 'string' ? value : ''}
                />
            )}
        </FieldFrame>
    );
}

export function CountedTextField({
    longest,
    name,
}: FieldProps & { readonly longest: number }) {
    const { value } = useCatalogueField(name);
    const { t } = useTranslation('catalogue');
    const length = typeof value === 'string' ? value.length : 0;
    return (
        <div className="flex flex-col gap-y-2">
            <LongTextField name={name} />
            <Text className="text-ui-fg-subtle" size="small">
                {t(length > longest ? 'form.tooLong' : 'form.length', {
                    length,
                    longest,
                })}
            </Text>
        </div>
    );
}

export function LongTextField({
    name,
    ...texts
}: FieldProps & OwnTextProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(
        name,
        texts,
    );
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Textarea
                    {...control}
                    className={CALM_WHEN_WRONG}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(target.value === '' ? null : target.value);
                    }}
                    ref={ref}
                    value={typeof value === 'string' ? value : ''}
                />
            )}
        </FieldFrame>
    );
}

export function NumberField({
    isPrice = false,
    name,
    ...texts
}: NumberFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(
        name,
        texts,
    );
    const scale = isPrice ? CENTS_IN_EURO : 1;
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    inputMode={isPrice ? 'decimal' : 'numeric'}
                    min={0}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(
                            target.value === ''
                                ? null
                                : Math.round(Number(target.value) * scale),
                        );
                    }}
                    ref={ref}
                    step={isPrice ? 0.01 : 1}
                    type="number"
                    value={typeof value === 'number' ? value / scale : ''}
                />
            )}
        </FieldFrame>
    );
}

export function SwitchField({ name }: FieldProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(name);
    return (
        <FieldFrame {...frame} isBeside>
            {(control) => (
                <Switch
                    {...control}
                    checked={value === true}
                    onBlur={onBlur}
                    onCheckedChange={onChange}
                    ref={ref}
                />
            )}
        </FieldFrame>
    );
}

export function ChoiceField({
    choices,
    name,
    ...texts
}: FieldProps & OwnTextProps & { readonly choices: readonly FieldChoice[] }) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(
        name,
        texts,
    );
    const chosen = choices.findIndex((choice) => choice.value === value);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Select
                    onValueChange={(index) =>
                        onChange(choices[Number(index)]?.value)
                    }
                    value={chosen === -1 ? '' : String(chosen)}
                >
                    <Select.Trigger {...control} onBlur={onBlur} ref={ref}>
                        <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                        {choices.map(({ label, value: one }, index) => (
                            <Select.Item
                                key={String(one)}
                                value={String(index)}
                            >
                                {label}
                            </Select.Item>
                        ))}
                    </Select.Content>
                </Select>
            )}
        </FieldFrame>
    );
}

export function DayField({ name }: FieldProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(target.value === '' ? null : target.value);
                    }}
                    ref={ref}
                    type="date"
                    value={typeof value === 'string' ? value : ''}
                />
            )}
        </FieldFrame>
    );
}

function shownMoment(value: unknown): string {
    return typeof value === 'string' && value !== '' ? toLocal(value) : '';
}

export function MomentField({ name }: FieldProps) {
    const { frame, onBlur, onChange, ref, value } = useCatalogueField(name);
    const [typed, setTyped] = useState<string | null>(null);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    onBlur={() => {
                        setTyped(null);
                        onBlur();
                    }}
                    onChange={({ target }) => {
                        setTyped(target.value);
                        onChange(
                            target.value === ''
                                ? null
                                : fromLocal(target.value),
                        );
                    }}
                    ref={ref}
                    type="datetime-local"
                    value={typed ?? shownMoment(value)}
                />
            )}
        </FieldFrame>
    );
}
