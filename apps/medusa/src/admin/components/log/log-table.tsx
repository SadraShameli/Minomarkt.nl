import { Button, StatusBadge, Table, Text } from '@medusajs/ui';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { momentText } from '~/admin/lib/moment-text';
import { ACTION_NAMES, RESULT_NAMES } from '~/modules/staff/access/log-texts';

import type { LogLine } from './read-log.ts';

const COLUMNS = [
    'time',
    'person',
    'action',
    'subject',
    'channel',
    'result',
] as const;

function nameOf(action: string): string {
    return Object.hasOwn(ACTION_NAMES, action)
        ? ACTION_NAMES[action as keyof typeof ACTION_NAMES]
        : action;
}

function textOf(value: unknown): string {
    return typeof value === 'string' ? value : JSON.stringify(value);
}

function Details({ details, role, subject }: LogLine) {
    const { t } = useTranslation('settings');
    const facts = [
        ...(role === null ? [] : [['role', t(`staff.roles.${role}`)]]),
        ...(subject === null ? [] : [['subject', subject]]),
        ...Object.entries(details).map(([name, value]) => [
            name,
            textOf(value),
        ]),
    ];
    return (
        <dl className="flex flex-col gap-y-1 py-2">
            {facts.map(([name, value]) => (
                <div className="flex gap-x-2" key={name}>
                    <Text asChild size="small" weight="plus">
                        <dt>
                            {t(`log.details.${name}`, { defaultValue: name })}
                        </dt>
                    </Text>
                    <Text asChild className="break-all" size="small">
                        <dd>{value}</dd>
                    </Text>
                </div>
            ))}
        </dl>
    );
}

export function LogTable({ lines }: { readonly lines: readonly LogLine[] }) {
    const [openId, setOpenId] = useState<string | null>(null);
    const { t } = useTranslation('settings');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((column) => (
                            <Table.HeaderCell key={column}>
                                {t(`log.columns.${column}`)}
                            </Table.HeaderCell>
                        ))}
                        <Table.HeaderCell />
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {lines.map((line) => {
                        const isOpen = openId === line.id;
                        return (
                            <Fragment key={line.id}>
                                <Table.Row>
                                    <Table.Cell>
                                        {momentText(line.time)}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {line.person?.name ??
                                            t('versions.shop')}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {nameOf(line.action)}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {line.order !== null && (
                                            <Link
                                                className="underline"
                                                to={`/orders/${line.order.id}`}
                                            >
                                                {`#${line.order.number}`}
                                            </Link>
                                        )}
                                    </Table.Cell>
                                    <Table.Cell>
                                        {t(`log.channels.${line.channel}`)}
                                    </Table.Cell>
                                    <Table.Cell>
                                        <StatusBadge
                                            color={
                                                line.result ===
                                                ActionResult.Done
                                                    ? 'green'
                                                    : 'orange'
                                            }
                                        >
                                            {RESULT_NAMES[line.result]}
                                        </StatusBadge>
                                    </Table.Cell>
                                    <Table.Cell>
                                        <Button
                                            aria-expanded={isOpen}
                                            onClick={() =>
                                                setOpenId(
                                                    isOpen ? null : line.id,
                                                )
                                            }
                                            size="small"
                                            type="button"
                                            variant="transparent"
                                        >
                                            {t('log.open')}
                                        </Button>
                                    </Table.Cell>
                                </Table.Row>
                                {isOpen && (
                                    <tr>
                                        <td
                                            className="px-6"
                                            colSpan={COLUMNS.length + 1}
                                        >
                                            <Details {...line} />
                                        </td>
                                    </tr>
                                )}
                            </Fragment>
                        );
                    })}
                </Table.Body>
            </Table>
        </div>
    );
}
