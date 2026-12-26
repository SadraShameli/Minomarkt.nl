import { Input, Label, Select } from '@medusajs/ui';
import { useId } from 'react';

interface FieldProps {
    readonly label: string;
    readonly onChange: (value: string) => void;
    readonly value: string;
}

interface ChoiceProps extends FieldProps {
    readonly choices: Readonly<Record<string, string>>;
}

export function Choice({ choices, label, onChange, value }: ChoiceProps) {
    const id = useId();
    return (
        <div className="flex w-56 flex-col gap-y-1">
            <Label htmlFor={id} size="small">
                {label}
            </Label>
            <Select onValueChange={onChange} size="small" value={value}>
                <Select.Trigger id={id}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    {Object.entries(choices).map(([choice, name]) => (
                        <Select.Item key={choice} value={choice}>
                            {name}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
        </div>
    );
}

export function DayField({ label, onChange, value }: FieldProps) {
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
                type="date"
                value={value}
            />
        </div>
    );
}
