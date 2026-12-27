import { Checkbox, Input, Label, Select, Switch } from '@medusajs/ui';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { CALM_WHEN_WRONG, FieldFrame } from './field-frame.tsx';
import {
    type SettingsFormValues,
    textKeyOf,
    useSettingsPlace,
} from './settings-context.ts';

const NO_CHOICE = 'none';

interface FieldProps {
    readonly name: string;
}

interface TextFieldProps extends FieldProps {
    readonly isNullable?: boolean;
    readonly type?:
        'datetime-local' | 'email' | 'tel' | 'text' | 'time' | 'url';
}

interface NumberFieldProps extends FieldProps {
    readonly scale?: number;
    readonly step?: number;
}

interface ChoiceFieldProps extends FieldProps {
    readonly choices: readonly string[];
    readonly closed?: readonly string[];
    readonly isNullable?: boolean;
    readonly labels?: Readonly<Record<string, string>>;
}

function scaled(value: number, scale: number): number {
    return scale === 1 ? value : Math.round(value * scale);
}

export function useSetting(name: string) {
    const { group } = useSettingsPlace();
    const { control } = useFormContext<SettingsFormValues>();
    const { field, fieldState } = useController({
        control,
        name: `content.${name}`,
    });
    const value: unknown = field.value;
    return {
        frame: {
            isEmpty: value === '' || value === null || value === undefined,
            isWrong: fieldState.invalid,
            textKey: textKeyOf(group, name),
        },
        onBlur: field.onBlur,
        onChange: field.onChange,
        ref: field.ref,
        value,
    };
}

export function TextField({
    isNullable = false,
    name,
    type = 'text',
}: TextFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useSetting(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(
                            isNullable && target.value === ''
                                ? null
                                : target.value,
                        );
                    }}
                    ref={ref}
                    type={type}
                    value={typeof value === 'string' ? value : ''}
                />
            )}
        </FieldFrame>
    );
}

export function NumberField({ name, scale = 1, step = 1 }: NumberFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useSetting(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    inputMode="decimal"
                    onBlur={onBlur}
                    onChange={({ target }) => {
                        onChange(
                            target.value === ''
                                ? null
                                : scaled(Number(target.value), scale),
                        );
                    }}
                    ref={ref}
                    step={step}
                    type="number"
                    value={typeof value === 'number' ? value / scale : ''}
                />
            )}
        </FieldFrame>
    );
}

export function SwitchField({
    label,
    name,
}: FieldProps & { readonly label?: string }) {
    const { frame, onBlur, onChange, ref, value } = useSetting(name);
    return (
        <FieldFrame {...frame} isBeside label={label}>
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
    closed = [],
    isNullable = false,
    labels = {},
    name,
}: ChoiceFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useSetting(name);
    const { t } = useTranslation('settings');
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Select
                    onValueChange={(chosen) => {
                        onChange(chosen === NO_CHOICE ? null : chosen);
                    }}
                    value={typeof value === 'string' ? value : NO_CHOICE}
                >
                    <Select.Trigger {...control} onBlur={onBlur} ref={ref}>
                        <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                        {isNullable && (
                            <Select.Item value={NO_CHOICE}>
                                {t('form.none')}
                            </Select.Item>
                        )}
                        {choices.map((choice) => (
                            <Select.Item
                                disabled={closed.includes(choice)}
                                key={choice}
                                value={choice}
                            >
                                {labels[choice] ??
                                    t(`${frame.textKey}.choices.${choice}`)}
                            </Select.Item>
                        ))}
                    </Select.Content>
                </Select>
            )}
        </FieldFrame>
    );
}

export function ChoicesField({
    choices,
    labels = {},
    name,
}: Pick<ChoiceFieldProps, 'choices' | 'labels' | 'name'>) {
    const id = useId();
    const { frame, onChange, value } = useSetting(name);
    const { t } = useTranslation('settings');
    const chosen: readonly unknown[] = Array.isArray(value) ? value : [];
    return (
        <FieldFrame {...frame} isEmpty={chosen.length === 0}>
            {(control) => (
                <div
                    {...control}
                    aria-label={t(`${frame.textKey}.label`)}
                    className="flex flex-col gap-y-2"
                    role="group"
                >
                    {choices.map((choice) => (
                        <div className="flex items-center gap-x-2" key={choice}>
                            <Checkbox
                                checked={chosen.includes(choice)}
                                id={`${id}-${choice}`}
                                onCheckedChange={(isOn) => {
                                    onChange(
                                        choices.filter((one) =>
                                            one === choice
                                                ? isOn === true
                                                : chosen.includes(one),
                                        ),
                                    );
                                }}
                            />
                            <Label htmlFor={`${id}-${choice}`} size="small">
                                {labels[choice] ??
                                    t(`${frame.textKey}.choices.${choice}`)}
                            </Label>
                        </div>
                    ))}
                </div>
            )}
        </FieldFrame>
    );
}
