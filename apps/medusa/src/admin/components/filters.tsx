import { clx, Input, Label, Select } from '@medusajs/ui';
import { useId } from 'react';

const ALL = 'all';

interface FilterProps {
    readonly label: string;
    readonly onChange: (value: string) => void;
    readonly value: string;
}

interface ChoiceProps extends FilterProps {
    readonly all?: string;
    readonly choices: readonly (readonly [value: string, name: string])[];
    readonly hidesLabel?: boolean;
    readonly isWide?: boolean;
}

export function Choice({
    all,
    choices,
    hidesLabel = false,
    isWide = false,
    label,
    onChange,
    value,
}: ChoiceProps) {
    const id = useId();
    return (
        <div className={clx('flex flex-col gap-y-1', !isWide && 'w-56')}>
            {!hidesLabel && (
                <Label htmlFor={id} size="small">
                    {label}
                </Label>
            )}
            <Select
                onValueChange={(chosen) =>
                    onChange(
                        all !== undefined && chosen === ALL ? '' : chosen,
                    )
                }
                size="small"
                value={all === undefined ? value : value || ALL}
            >
                <Select.Trigger
                    aria-label={hidesLabel ? label : undefined}
                    id={id}
                >
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    {all !== undefined && (
                        <Select.Item value={ALL}>{all}</Select.Item>
                    )}
                    {choices.map(([choice, name]) => (
                        <Select.Item key={choice} value={choice}>
                            {name}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
        </div>
    );
}

export function FilterField({
    label,
    onChange,
    type = 'date',
    value,
}: FilterProps & { readonly type?: 'date' | 'text' | 'time' }) {
    const id = useId();
    return (
        <div className="flex flex-col gap-y-1">
            <Label htmlFor={id} size="small">
                {label}
            </Label>
            <Input
                id={id}
                onChange={({ target }) => onChange(target.value)}
                size="small"
                type={type}
                value={value}
            />
        </div>
    );
}
