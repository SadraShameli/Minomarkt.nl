import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Sparkles } from '@medusajs/icons';
import {
    Button,
    Container,
    Drawer,
    Heading,
    Table,
    Tabs,
    Text,
} from '@medusajs/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { PointsFilter } from '../../../workflows/customers/points-filter.ts';
import { askShop } from '../../components/access/ask-shop.ts';
import { Fault, Line, PersonBlock } from '../../components/customers/block.tsx';
import { Pages } from '../../components/customers/pages.tsx';
import { PointsTable } from '../../components/customers/points-table.tsx';
import { dayText } from '../../components/customers/texts.ts';
import { CUSTOMERS_KEY } from '../../lib/customers/api.ts';
import { CorrectPoints } from './parts/correct.tsx';

const PER_PAGE = 20;

const Balance = z.object({
    balance: z.int(),
    customerId: z.string(),
    email: z.string(),
    expiryIsUnknown: z.boolean(),
    held: z.int(),
    name: z.string(),
    nextExpiry: z.object({ day: z.string(), points: z.int() }).nullable(),
    pending: z.int(),
});

type Balance = z.infer<typeof Balance>;

const FoundBalances = z.object({
    customers: z.array(Balance),
    sum: z.int(),
    total: z.int(),
});

async function readBalances(filter: PointsFilter, page: number) {
    const asked = await askShop(
        `/admin/shop/points?filter=${filter}&page=${page}`,
    );
    if (!asked.isDone) {
        throw new Error('The points could not be read');
    }
    return FoundBalances.parse(asked.answer);
}

function History({ customerId, name }: { customerId: string; name: string }) {
    const { t } = useTranslation('customers');
    const [pointsPage, setPointsPage] = useState(1);
    const [isOpen, setIsOpen] = useState(false);
    return (
        <Drawer onOpenChange={setIsOpen} open={isOpen}>
            <Drawer.Trigger asChild>
                <Button size="small" variant="transparent">
                    {t('points.history')}
                </Button>
            </Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>{t('points.history')}</Drawer.Title>
                    <Drawer.Description>{name}</Drawer.Description>
                </Drawer.Header>
                <Drawer.Body className="overflow-auto">
                    <PersonBlock
                        pages={{ ordersPage: 1, pointsPage }}
                        person={customerId}
                        title={t('points.title')}
                    >
                        {({ points }) =>
                            points === null || points.total === 0 ? (
                                <Line>{t('points.empty')}</Line>
                            ) : (
                                <>
                                    <PointsTable entries={points.entries} />
                                    <Pages
                                        onPage={setPointsPage}
                                        page={pointsPage}
                                        perPage={PER_PAGE}
                                        total={points.total}
                                    />
                                </>
                            )
                        }
                    </PersonBlock>
                </Drawer.Body>
            </Drawer.Content>
        </Drawer>
    );
}

function BalanceRow({ customer }: { readonly customer: Balance }) {
    const { t } = useTranslation('customers');
    const { customerId, email, name, nextExpiry } = customer;
    const shown = name || email;
    return (
        <Table.Row>
            <Table.Cell>
                <Link to={`/customers/${customerId}`}>{shown}</Link>
            </Table.Cell>
            <Table.Cell>{customer.balance}</Table.Cell>
            <Table.Cell>{customer.pending || ''}</Table.Cell>
            <Table.Cell>
                {customer.expiryIsUnknown
                    ? t('points.expiryUnknownShort')
                    : nextExpiry &&
                      t('points.expiry', {
                          count: nextExpiry.points,
                          day: dayText(nextExpiry.day),
                      })}
            </Table.Cell>
            <Table.Cell>
                <div className="flex justify-end gap-x-2">
                    <History customerId={customerId} name={shown} />
                    <CorrectPoints customerId={customerId} name={shown} />
                </div>
            </Table.Cell>
        </Table.Row>
    );
}

export default function PointsPage() {
    const { t } = useTranslation('customers');
    const [question, setQuestion] = useSearchParams();
    const filter =
        Object.values(PointsFilter).find(
            (one) => one === question.get('filter'),
        ) ?? PointsFilter.All;
    const page = Math.max(1, Math.trunc(Number(question.get('page')) || 1));
    const { data, isError, isPending, refetch } = useQuery({
        queryFn: () => readBalances(filter, page),
        queryKey: [...CUSTOMERS_KEY, 'balances', filter, page],
    });

    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading>{t('points.title')}</Heading>
                {data && (
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('points.sum', {
                            count: data.total,
                            points: data.sum,
                        })}
                    </Text>
                )}
            </div>
            <Tabs
                onValueChange={(next) => setQuestion({ filter: next })}
                value={filter}
            >
                <Tabs.List className="flex-wrap px-6 py-4">
                    {Object.values(PointsFilter).map((one) => (
                        <Tabs.Trigger key={one} value={one}>
                            {t(`points.filters.${one}`)}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
            </Tabs>
            {isPending && <Line>{t('loading')}</Line>}
            {isError && <Fault onRetry={() => void refetch()} />}
            {data?.customers.length === 0 && (
                <Line>{t('points.nobody')}</Line>
            )}
            {data && data.customers.length > 0 && (
                <>
                    <div className="overflow-x-auto">
                        <Table>
                            <Table.Header>
                                <Table.Row>
                                    {(
                                        [
                                            'customer',
                                            'balance',
                                            'pending',
                                            'nextExpiry',
                                        ] as const
                                    ).map((name) => (
                                        <Table.HeaderCell key={name}>
                                            {t(`points.list.${name}`)}
                                        </Table.HeaderCell>
                                    ))}
                                    <Table.HeaderCell>
                                        <span className="sr-only">
                                            {t('points.list.actions')}
                                        </span>
                                    </Table.HeaderCell>
                                </Table.Row>
                            </Table.Header>
                            <Table.Body>
                                {data.customers.map((customer) => (
                                    <BalanceRow
                                        customer={customer}
                                        key={customer.customerId}
                                    />
                                ))}
                            </Table.Body>
                        </Table>
                    </div>
                    <Pages
                        onPage={(next) =>
                            setQuestion({ filter, page: String(next) })
                        }
                        page={page}
                        perPage={PER_PAGE}
                        total={data.total}
                    />
                </>
            )}
        </Container>
    );
}

export const config = defineRouteConfig({
    icon: Sparkles,
    label: 'points.title',
    translationNs: 'customers',
});
