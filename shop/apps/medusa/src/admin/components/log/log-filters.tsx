import { Button, Input, Label, Select } from '@medusajs/ui';
import { Channel } from '@minomarkt/shared/values/people';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import {
    ACTION_NAMES,
    RESULT_NAMES,
} from '../../../modules/staff/access/log-texts.ts';
import { useStaffList } from '../staff/read-staff.ts';
import type { LogFilter } from './read-log.ts';

const EVERYTHING = 'all';

interface LogFiltersProps {
    readonly onChange: (filter: LogFilter, value: string) => void;
    readonly onReset: () => void;
    readonly valueOf: (filter: LogFilter) => string;
}

interface ChoiceProps {
    readonly choices: Readonly<Record<string, string>>;
    readonly label: string;
    readonly onChange: (value: string) => void;
    readonly value: string;
}

function Choice({ choices, label, onChange, value }: ChoiceProps) {
    const id = useId();
    const { t } = useTranslation('settings');
    return (
        <div className="flex flex-col gap-y-1">
            <Label htmlFor={id} size="small">
                {label}
            </Label>
            <Select
                onValueChange={(chosen) =>
                    onChange(chosen === EVERYTHING ? '' : chosen)
                }
                value={value || EVERYTHING}
            >
                <Select.Trigger id={id}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={EVERYTHING}>{t('log.all')}</Select.Item>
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

function Typed({
    label,
    onChange,
    type,
    value,
}: Omit<ChoiceProps, 'choices'> & { readonly type: 'date' | 'text' }) {
    const id = useId();
    return (
        <div className="flex flex-col gap-y-1">
            <Label htmlFor={id} size="small">
                {label}
            </Label>
            <Input
                id={id}
                onChange={({ target }) => onChange(target.value)}
                type={type}
                value={value}
            />
        </div>
    );
}

export function LogFilters({ onChange, onReset, valueOf }: LogFiltersProps) {
    const { t } = useTranslation('settings');
    const { data: staff = [] } = useStaffList();
    const channels = Object.fromEntries(
        Object.values(Channel)
            .filter((channel) => channel !== Channel.Site)
            .map((channel) => [channel, t(`log.channels.${channel}`)]),
    );
    const people = Object.fromEntries(staff.map(({ id, name }) => [id, name]));
    const propsOf = (filter: LogFilter) => ({
        label: t(`log.filters.${filter}`),
        onChange: (value: string) => onChange(filter, value),
        value: valueOf(filter),
    });
    return (
        <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-4">
            <Choice {...propsOf('result')} choices={RESULT_NAMES} />
            <Choice {...propsOf('person')} choices={people} />
            <Choice {...propsOf('channel')} choices={channels} />
            <Choice {...propsOf('action')} choices={ACTION_NAMES} />
            <Typed {...propsOf('order')} type="text" />
            <Typed {...propsOf('from')} type="date" />
            <Typed {...propsOf('until')} type="date" />
            <Button onClick={onReset} type="button" variant="transparent">
                {t('log.reset')}
            </Button>
        </div>
    );
}
