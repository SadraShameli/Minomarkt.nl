import { Checkbox, Input, Label, Text } from '@medusajs/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CouponChoice } from '../../lib/coupons/api.ts';

interface ChoiceListProps {
    readonly choices: readonly CouponChoice[];
    readonly label: string;
    readonly onChange: (ids: string[]) => void;
    readonly value: readonly string[];
}

export function ChoiceList({
    choices,
    label,
    onChange,
    value,
}: ChoiceListProps) {
    const { t } = useTranslation('customers');
    const list = useId();
    const [words, setWords] = useState('');
    const wanted = words.trim().toLowerCase();
    const shown = choices.filter(
        ({ id, name }) =>
            value.includes(id) || name.toLowerCase().includes(wanted),
    );

    function toggle(id: string, isChosen: boolean): void {
        onChange(
            isChosen ? [...value, id] : value.filter((other) => other !== id),
        );
    }

    return (
        <fieldset className="flex flex-col gap-y-2">
            <Text asChild size="small" weight="plus">
                <legend className="mb-2">
                    {label}
                    {value.length > 0 && ` (${value.length})`}
                </legend>
            </Text>
            <Input
                aria-label={t('coupons.searchIn', { label })}
                onChange={({ target }) => setWords(target.value)}
                placeholder={t('coupons.search')}
                size="small"
                type="search"
                value={words}
            />
            <ul className="border-ui-border-base flex max-h-48 flex-col gap-y-2 overflow-auto rounded-md border p-3">
                {shown.map(({ id, name }) => (
                    <li className="flex items-center gap-x-2" key={id}>
                        <Checkbox
                            checked={value.includes(id)}
                            id={`${list}-${id}`}
                            onCheckedChange={(checked) =>
                                toggle(id, checked === true)
                            }
                        />
                        <Label htmlFor={`${list}-${id}`} size="small">
                            {name}
                        </Label>
                    </li>
                ))}
                {shown.length === 0 && (
                    <Text asChild size="small">
                        <li>{t('coupons.noChoice')}</li>
                    </Text>
                )}
            </ul>
        </fieldset>
    );
}
