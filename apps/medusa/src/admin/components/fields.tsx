import {
    Checkbox,
    Input,
    Label,
    Select,
    Switch,
    Text,
    Textarea,
} from '@medusajs/ui';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { fromLocal, toLocal } from '../lib/local-moment.ts';
import { type OwnTexts, useField } from './field-place.ts';
import {
    CALM_WHEN_WRONG,
    type ControlProps,
    FieldFrame,
} from './settings/field-frame.tsx';

const CENTS_IN_EURO = 100;
const CENT = 0.01;

interface FieldProps extends OwnTexts {
    readonly isLocked?: boolean;
    readonly name: string;
}

interface TextFieldProps extends FieldProps {
    readonly inputMode?: 'decimal' | 'numeric';
    readonly isNullable?: boolean;
    readonly longest?: number;
    readonly type?: 'date' | 'email' | 'tel' | 'text' | 'time' | 'url';
}

interface NumberFieldProps extends FieldProps {
    readonly isPrice?: boolean;
    readonly scale?: number;
    readonly step?: number;
}

interface FieldChoice {
    readonly label: string;
    readonly value: boolean | number | string | null;
}

interface ChoiceFieldProps extends FieldProps {
    readonly choices: readonly (FieldChoice | string)[];
    readonly closed?: readonly string[];
    readonly isNullable?: boolean;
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
    const { frame, onChange, value } = useField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => children(control, value, onChange)}
        </FieldFrame>
    );
}

export function TextField({
    inputMode,
    isLocked,
    isNullable = false,
    longest,
    name,
    type = 'text',
    ...texts
}: TextFieldProps) {
    const { emptyText, frame, onBlur, onChange, ref, value } = useField(
        name,
        texts,
    );
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    disabled={isLocked}
                    inputMode={inputMode}
                    maxLength={longest}
                    onBlur={onBlur}
                    onChange={({ target }) =>
                        onChange(
                            target.value || (isNullable ? null : emptyText),
                        )
                    }
                    ref={ref}
                    type={type}
                    value={typeof value === 'string' ? value : ''}
                />
            )}
        </FieldFrame>
    );
}

export function LongTextField({
    longest,
    name,
    ...texts
}: FieldProps & { readonly longest?: number }) {
    const { emptyText, frame, onBlur, onChange, ref, value } = useField(
        name,
        texts,
    );
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Textarea
                    {...control}
                    className={CALM_WHEN_WRONG}
                    maxLength={longest}
                    onBlur={onBlur}
                    onChange={({ target }) =>
                        onChange(target.value || emptyText)
                    }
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
    const { value } = useField(name);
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

export function NumberField({
    isPrice = false,
    name,
    scale = isPrice ? CENTS_IN_EURO : 1,
    step = isPrice ? CENT : 1,
    ...texts
}: NumberFieldProps) {
    const { frame, onBlur, onChange, onlyWholeNumbers, ref, value } = useField(
        name,
        texts,
    );

    function toValue(typed: string): number | null {
        if (typed === '') {
            return null;
        }
        return scale === 1 && !onlyWholeNumbers
            ? Number(typed)
            : Math.round(Number(typed) * scale);
    }

    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    inputMode={
                        onlyWholeNumbers && scale === 1 ? 'numeric' : 'decimal'
                    }
                    min={onlyWholeNumbers ? 0 : undefined}
                    onBlur={onBlur}
                    onChange={({ target }) => onChange(toValue(target.value))}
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
    isLocked,
    label,
    name,
}: FieldProps & { readonly label?: string }) {
    const { frame, onBlur, onChange, ref, value } = useField(name);
    return (
        <FieldFrame {...frame} isBeside label={label}>
            {(control) => (
                <Switch
                    {...control}
                    checked={value === true}
                    disabled={isLocked}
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
    isLocked,
    isNullable = false,
    name,
    ...texts
}: ChoiceFieldProps) {
    const { frame, onBlur, onChange, ref, value } = useField(name, texts);
    const { t } = useTranslation('settings');
    const options = [
        ...(isNullable ? [{ label: t('form.none'), value: null }] : []),
        ...choices.map((choice) =>
            typeof choice === 'string'
                ? {
                      label: t(`${frame.textKey}.choices.${choice}`),
                      value: choice,
                  }
                : choice,
        ),
    ];
    const chosen = options.findIndex((option) => option.value === value);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Select
                    disabled={isLocked}
                    onValueChange={(index) =>
                        onChange(options[Number(index)]?.value)
                    }
                    value={chosen === -1 ? '' : String(chosen)}
                >
                    <Select.Trigger {...control} onBlur={onBlur} ref={ref}>
                        <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                        {options.map(({ label, value: one }, index) => (
                            <Select.Item
                                disabled={closed.includes(String(one))}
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

export function Ticks<Choice extends string>({
    choices,
    chosen,
    labelOf,
    onChange,
}: {
    readonly choices: readonly Choice[];
    readonly chosen: readonly unknown[];
    readonly labelOf: (choice: Choice) => string;
    readonly onChange: (chosen: Choice[]) => void;
}) {
    const id = useId();
    return choices.map((choice) => (
        <div className="flex items-center gap-x-2" key={choice}>
            <Checkbox
                checked={chosen.includes(choice)}
                id={`${id}-${choice}`}
                onCheckedChange={(isOn) =>
                    onChange(
                        choices.filter((one) =>
                            one === choice
                                ? isOn === true
                                : chosen.includes(one),
                        ),
                    )
                }
            />
            <Label htmlFor={`${id}-${choice}`} size="small">
                {labelOf(choice)}
            </Label>
        </div>
    ));
}

export function ChoicesField({
    choices,
    name,
}: FieldProps & { readonly choices: readonly string[] }) {
    const { frame, onChange, value } = useField(name);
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
                    <Ticks
                        choices={choices}
                        chosen={chosen}
                        labelOf={(choice) =>
                            t(`${frame.textKey}.choices.${choice}`)
                        }
                        onChange={onChange}
                    />
                </div>
            )}
        </FieldFrame>
    );
}

function shownMoment(value: unknown): string {
    const moment = Moment.safeParse(value);
    return moment.success ? toLocal(moment.data) : '';
}

export function MomentField({ name }: FieldProps) {
    const { frame, onBlur, onChange, ref, value } = useField(name);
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
                                : (fromLocal(target.value) ?? target.value),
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
