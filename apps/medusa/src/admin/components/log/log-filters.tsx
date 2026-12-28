import { Button } from '@medusajs/ui';
import { Channel } from '@minomarkt/shared/values/people';
import { useTranslation } from 'react-i18next';

import { Choice, FilterField } from '~/admin/components/filters';
import { useStaffList } from '~/admin/components/staff/read-staff';
import { ACTION_NAMES, RESULT_NAMES } from '~/modules/staff/access/log-texts';

import type { LogFilter } from './read-log';

interface LogFiltersProps {
    readonly onChange: (filter: LogFilter, value: string) => void;
    readonly onReset: () => void;
    readonly valueOf: (filter: LogFilter) => string;
}

export function LogFilters({ onChange, onReset, valueOf }: LogFiltersProps) {
    const { t } = useTranslation('settings');
    const { data: staff = [] } = useStaffList();
    const channels = Object.values(Channel)
        .filter((channel) => channel !== Channel.Site)
        .map((channel) => [channel, t(`log.channels.${channel}`)] as const);
    const propsOf = (filter: LogFilter) => ({
        label: t(`log.filters.${filter}`),
        onChange: (value: string) => onChange(filter, value),
        value: valueOf(filter),
    });
    const listOf = (filter: LogFilter) => ({
        ...propsOf(filter),
        all: t('log.all'),
        isWide: true,
    });
    return (
        <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-4">
            <Choice
                {...listOf('result')}
                choices={Object.entries(RESULT_NAMES)}
            />
            <Choice
                {...listOf('person')}
                choices={staff.map(({ id, name }) => [id, name])}
            />
            <Choice {...listOf('channel')} choices={channels} />
            <Choice
                {...listOf('action')}
                choices={Object.entries(ACTION_NAMES)}
            />
            <FilterField {...propsOf('order')} type="text" />
            <FilterField {...propsOf('from')} />
            <FilterField {...propsOf('until')} />
            <Button onClick={onReset} type="button" variant="transparent">
                {t('log.reset')}
            </Button>
        </div>
    );
}
