import { Table } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { momentText } from '@minomarkt/shared/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StateBadge } from '~/admin/components/orders/state-badge';
import { Pages } from '~/admin/components/pages';
import type { PersonOrder } from '~/admin/lib/customers/api';

import { Line, PersonBlock } from './block';

const PER_PAGE = 20;

function OrdersTable({ orders }: { readonly orders: readonly PersonOrder[] }) {
    const { t } = useTranslation('customers');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {(
                            ['number', 'state', 'placedAt', 'total'] as const
                        ).map((name) => (
                            <Table.HeaderCell key={name}>
                                {t(`orders.columns.${name}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {orders.map((order) => (
                        <Table.Row key={order.id}>
                            <Table.Cell>
                                <Link to={`/orders/${order.id}`}>
                                    #{order.number}
                                </Link>
                            </Table.Cell>
                            <Table.Cell>
                                <StateBadge state={order.state} />
                            </Table.Cell>
                            <Table.Cell className="whitespace-nowrap">
                                {momentText(order.placedAt)}
                            </Table.Cell>
                            <Table.Cell>
                                {amountText(order.totalCents)}
                            </Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}

export function PersonOrders({ person }: { readonly person: string }) {
    const { t } = useTranslation('customers');
    const [ordersPage, setOrdersPage] = useState(1);
    return (
        <PersonBlock
            pages={{ ordersPage, pointsPage: 1 }}
            person={person}
            title={t('orders.title')}
        >
            {({ orders }) =>
                orders.total === 0 ? (
                    <Line>{t('orders.empty')}</Line>
                ) : (
                    <>
                        <OrdersTable orders={orders.orders} />
                        <Pages
                            onPage={setOrdersPage}
                            page={ordersPage}
                            perPage={PER_PAGE}
                            total={orders.total}
                        />
                    </>
                )
            }
        </PersonBlock>
    );
}
