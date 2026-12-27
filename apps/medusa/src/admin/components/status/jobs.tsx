import { StatusBadge, Table, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { useMomentText } from './block.tsx';
import type { Job } from './read-status.ts';

const COLUMNS = ['name', 'times', 'health', 'lastGood', 'length', 'result'];
const DAILY = /^\d{2}:\d{2}$/;
const EVERY = /^\*\/(\d+) /;

function useTimesText() {
    const { t } = useTranslation('settings');
    return (times: string): string => {
        if (DAILY.test(times)) {
            return t('status.times.daily', { time: times });
        }
        const minutes = EVERY.exec(times)?.[1];
        if (minutes !== undefined) {
            return t('status.times.minutes', { minutes });
        }
        return t(
            times.startsWith('* ')
                ? 'status.times.minute'
                : 'status.times.hour',
        );
    };
}

function useResultText() {
    const { t } = useTranslation('settings');
    return ({ error, health, result }: Job): string => {
        if (health === 'failed' && error !== null) {
            return error;
        }
        return Object.entries(result ?? {})
            .filter(([, value]) => typeof value !== 'object')
            .map(([name, value]) =>
                [
                    t(`status.results.${name}`, { defaultValue: name }),
                    String(value),
                ].join(': '),
            )
            .join(', ');
    };
}

export function Jobs({ jobs }: { readonly jobs: readonly Job[] }) {
    const { t } = useTranslation('settings');
    const momentText = useMomentText();
    const resultText = useResultText();
    const timesText = useTimesText();
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((column) => (
                            <Table.HeaderCell key={column}>
                                {t(`status.columns.${column}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {jobs.map((job) => (
                        <Table.Row key={job.name}>
                            <Table.Cell>
                                {t(`status.jobNames.${job.name}`, {
                                    defaultValue: job.name,
                                })}
                            </Table.Cell>
                            <Table.Cell>{timesText(job.times)}</Table.Cell>
                            <Table.Cell>
                                <StatusBadge
                                    color={
                                        job.health === 'good'
                                            ? 'green'
                                            : 'orange'
                                    }
                                >
                                    {t(`status.health.${job.health}`)}
                                </StatusBadge>
                            </Table.Cell>
                            <Table.Cell>
                                {momentText(job.lastGoodAt)}
                            </Table.Cell>
                            <Table.Cell>
                                {job.seconds === null
                                    ? ''
                                    : t('status.seconds', {
                                          seconds: Math.round(job.seconds),
                                      })}
                            </Table.Cell>
                            <Table.Cell>
                                <Text
                                    className="max-w-60 truncate"
                                    size="small"
                                >
                                    {resultText(job)}
                                </Text>
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}
