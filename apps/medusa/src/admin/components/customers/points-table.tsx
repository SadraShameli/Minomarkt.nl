import { Table } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import type { PointsLine } from '~/admin/lib/customers/api';

import { signedPoints } from './texts.ts';

export function PointsTable({
    entries,
}: {
    readonly entries: readonly PointsLine[];
}) {
    const { t } = useTranslation('customers');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {(
                            [
                                'at',
                                'kind',
                                'points',
                                'order',
                                'reason',
                                'person',
                            ] as const
                        ).map((name) => (
                            <Table.HeaderCell key={name}>
                                {t(`points.columns.${name}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {entries.map((entry) => (
                        <Table.Row key={entry.id}>
                            <Table.Cell className="whitespace-nowrap">
                                {momentText(entry.at)}
                            </Table.Cell>
                            <Table.Cell>
                                {t(`points.kinds.${entry.kind}`)}
                                {entry.state !== 'final' &&
                                    ` (${t(`points.states.${entry.state}`)})`}
                            </Table.Cell>
                            <Table.Cell>
                                {signedPoints(entry.points)}
                            </Table.Cell>
                            <Table.Cell>
                                {entry.order && (
                                    <Link to={`/orders/${entry.order.id}`}>
                                        #{entry.order.number}
                                    </Link>
                                )}
                            </Table.Cell>
                            <Table.Cell>{entry.reason}</Table.Cell>
                            <Table.Cell>{entry.person?.name}</Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}
