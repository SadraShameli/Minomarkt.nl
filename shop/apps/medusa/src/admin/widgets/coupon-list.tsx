import { defineWidgetConfig } from '@medusajs/admin-sdk';
import {
    Button,
    Container,
    createDataTableColumnHelper,
    DataTable,
    Heading,
    Select,
    Text,
    useDataTable,
} from '@medusajs/ui';
import { dateText, dayText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { CouponState } from '../../workflows/customers/coupon-state.ts';
import { OwnerOnly } from '../components/access/owner-only.tsx';
import { CouponDrawer } from '../components/coupons/form.tsx';
import {
    COUPONS_KEY,
    type CouponForStaff,
    readCoupons,
} from '../components/coupons/read-coupons.ts';
import { CouponStateBadge } from '../components/coupons/state-badge.tsx';

const ALL = 'all';
const PER_PAGE = 20;

const column = createDataTableColumnHelper<CouponForStaff>();

function useColumns() {
    const { t } = useTranslation('coupons');
    return useMemo(
        () => [
            column.display({
                cell: ({ row }) => (
                    <Text size="small" weight="plus">
                        {row.original.coupon.code}
                    </Text>
                ),
                header: t('columns.code'),
                id: 'code',
            }),
            column.display({
                cell: ({ row }) => row.original.discount,
                header: t('columns.discount'),
                id: 'discount',
            }),
            column.display({
                cell: ({ row: { original } }) => {
                    const limit = original.coupon.conditions.timesInTotal;
                    return limit === null
                        ? original.used
                        : t('usedOf', { limit, used: original.used });
                },
                header: t('columns.used'),
                id: 'used',
            }),
            column.display({
                cell: ({ row }) => dateText(row.original.madeAt),
                header: t('columns.madeAt'),
                id: 'madeAt',
            }),
            column.display({
                cell: ({ row }) => {
                    const { endsOn } = row.original.coupon;
                    return endsOn === null ? '–' : dayText(endsOn);
                },
                header: t('columns.lastDay'),
                id: 'lastDay',
            }),
            column.display({
                cell: ({ row }) => {
                    const { minimumCents } = row.original.coupon.conditions;
                    return minimumCents === null
                        ? '–'
                        : amountText(minimumCents);
                },
                header: t('columns.minimum'),
                id: 'minimum',
            }),
            column.display({
                cell: ({ row }) => (
                    <Text className="whitespace-normal" size="small">
                        {row.original.conditions.join(' ') || '–'}
                    </Text>
                ),
                header: t('columns.conditions'),
                id: 'conditions',
                maxSize: 420,
                minSize: 320,
            }),
            column.display({
                cell: ({ row }) => <CouponStateBadge {...row.original} />,
                header: t('columns.state'),
                id: 'state',
            }),
        ],
        [t],
    );
}

function Coupons() {
    const { t } = useTranslation('coupons');
    const navigate = useNavigate();
    const [question, setQuestion] = useSearchParams();
    const [isMaking, setIsMaking] = useState(false);
    const page = Math.max(1, Math.trunc(Number(question.get('page')) || 1));
    const { data, isError, isPending, refetch } = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () => readCoupons(question),
        queryKey: [...COUPONS_KEY, 'list', question.toString()],
    });

    function change(name: 'page' | 'state' | 'words', value: string): void {
        const next = new URLSearchParams(question);
        if (value === '') {
            next.delete(name);
        } else {
            next.set(name, value);
        }
        if (name !== 'page') {
            next.delete('page');
        }
        setQuestion(next, { replace: true });
    }

    function open(id: string): void {
        void navigate(`/promotions/${encodeURIComponent(id)}`);
    }

    const instance = useDataTable({
        autoResetPageIndex: false,
        columns: useColumns(),
        data: data?.coupons ?? [],
        getRowId: ({ id }) => id,
        isLoading: isPending,
        onRowClick: (_event, { id }) => open(id),
        pagination: {
            onPaginationChange: ({ pageIndex }) =>
                change('page', String(pageIndex + 1)),
            state: { pageIndex: page - 1, pageSize: PER_PAGE },
        },
        rowCount: data?.total ?? 0,
        search: {
            onSearchChange: (words) => change('words', words),
            state: question.get('words') ?? '',
        },
    });

    return (
        <Container className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <Heading>{t('title')}</Heading>
                <Button onClick={() => setIsMaking(true)} size="small">
                    {t('actions.make')}
                </Button>
            </div>
            {isError ? (
                <div className="flex flex-col items-start gap-y-4 px-6 py-4">
                    <Text>{t('failed')}</Text>
                    <Button onClick={() => void refetch()} variant="secondary">
                        {t('retry')}
                    </Button>
                </div>
            ) : (
                <DataTable instance={instance}>
                    <DataTable.Toolbar className="flex flex-col items-start justify-between gap-2 md:flex-row md:items-center">
                        <div className="w-56">
                            <Select
                                onValueChange={(state) =>
                                    change('state', state === ALL ? '' : state)
                                }
                                size="small"
                                value={question.get('state') ?? ALL}
                            >
                                <Select.Trigger
                                    aria-label={t('filters.state')}
                                >
                                    <Select.Value />
                                </Select.Trigger>
                                <Select.Content>
                                    <Select.Item value={ALL}>
                                        {t('filters.all')}
                                    </Select.Item>
                                    {Object.values(CouponState).map(
                                        (state) => (
                                            <Select.Item
                                                key={state}
                                                value={state}
                                            >
                                                {t(`filters.states.${state}`)}
                                            </Select.Item>
                                        ),
                                    )}
                                </Select.Content>
                            </Select>
                        </div>
                        <DataTable.Search placeholder={t('filters.search')} />
                    </DataTable.Toolbar>
                    <DataTable.Table
                        emptyState={{
                            empty: { heading: t('empty') },
                            filtered: { heading: t('empty') },
                        }}
                    />
                    <DataTable.Pagination
                        translations={{
                            next: t('pages.next'),
                            of: t('pages.of'),
                            pages: t('pages.pages'),
                            prev: t('pages.prev'),
                            results: t('pages.results'),
                        }}
                    />
                </DataTable>
            )}
            <CouponDrawer
                coupon={null}
                isOpen={isMaking}
                onClose={() => setIsMaking(false)}
                onSaved={open}
            />
        </Container>
    );
}

export default function CouponList() {
    const { t } = useTranslation('coupons');
    return (
        <OwnerOnly
            instead={
                <Container>
                    <Text>{t('ownerOnly')}</Text>
                </Container>
            }
        >
            <Coupons />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'coupon-list',
    zone: 'promotion.list',
});
