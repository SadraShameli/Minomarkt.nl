import { Button, Table } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
    Line,
    PersonBlock,
    Row,
} from '../../../components/customers/block.tsx';
import { Pages } from '../../../components/customers/pages.tsx';
import { euroText } from '../../../components/customers/texts.ts';
import { StateBadge } from '../../../components/orders/state-badge.tsx';
import type { PersonOrder } from '../../../lib/customers/api.ts';
import { momentText } from '../../../lib/moment-text.ts';
import { GuestData } from './data.tsx';

const PER_PAGE = 20;

function OrdersTable({ orders }: { readonly orders: readonly PersonOrder[] }) {
    const { t } = useTranslation('customers');
    return (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {(['number', 'placedAt', 'state', 'total'] as const).map(
                            (name) => (
                                <Table.HeaderCell key={name}>
                                    {t(`orders.columns.${name}`)}
                                </Table.HeaderCell>
                            ),
                        )}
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
                            <Table.Cell>{momentText(order.placedAt)}</Table.Cell>
                            <Table.Cell>
                                <StateBadge state={order.state} />
                            </Table.Cell>
                            <Table.Cell>{euroText(order.totalCents)}</Table.Cell>
                        </Table.Row>
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}

export function GuestPage({
    onBack,
    onErased,
    person,
}: {
    readonly onBack: () => void;
    readonly onErased: () => void;
    readonly person: string;
}) {
    const { t } = useTranslation('customers');
    const [ordersPage, setOrdersPage] = useState(1);
    const pages = { ordersPage, pointsPage: 1 };
    return (
        <div className="flex flex-col gap-y-3">
            <div>
                <Button onClick={onBack} size="small" variant="secondary">
                    {t('people.back')}
                </Button>
            </div>
            <PersonBlock
                pages={pages}
                person={person}
                title={t('people.contact')}
            >
                {({ person: { contact, customerId, sameEmailAsAnother } }) => (
                    <>
                        <dl className="divide-y">
                            <Row label={t('people.name')}>
                                {[contact.firstName, contact.lastName]
                                    .filter(Boolean)
                                    .join(' ') || t('people.noName')}
                            </Row>
                            <Row label={t('people.email')}>
                                {contact.email ?? t('people.notGiven')}
                            </Row>
                            <Row label={t('people.phone')}>
                                {contact.phone || t('people.notGiven')}
                            </Row>
                        </dl>
                        {sameEmailAsAnother && (
                            <Line>{t('people.alsoAccount')}</Line>
                        )}
                        {customerId !== null && (
                            <div className="px-6 py-4">
                                <Button asChild size="small" variant="secondary">
                                    <Link
                                        to={`/customers/${encodeURIComponent(customerId)}`}
                                    >
                                        {t('people.shopPage')}
                                    </Link>
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </PersonBlock>
            <PersonBlock
                pages={pages}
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
            <PersonBlock pages={pages} person={person} title={t('data.title')}>
                {({ person: { contact } }) => {
                    const known = contact.email ?? contact.phone;
                    return known === '' ? (
                        <Line>{t('data.noContact')}</Line>
                    ) : (
                        <GuestData contact={known} onDone={onErased} />
                    );
                }}
            </PersonBlock>
        </div>
    );
}
