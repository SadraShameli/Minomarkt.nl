import { defineWidgetConfig } from '@medusajs/admin-sdk';
import {
    Button,
    Container,
    createDataTableColumnHelper,
    DataTable,
    Heading,
    Select,
    StatusBadge,
    useDataTable,
} from '@medusajs/ui';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { CouponState } from '../../workflows/customers/coupon-state.ts';
import { OwnerOnly } from '../components/access/owner-only.tsx';
import { CouponDrawer } from '../components/coupons/form.tsx';
import { STATE_COLORS } from '../components/coupons/state-colors.ts';
import { Fault } from '../components/customers/block.tsx';
import { dateText, dayText, euroText } from '../components/customers/texts.ts';
import { type CouponForStaff, useCoupons } from '../lib/coupons/api.ts';

const ALL = 'all';
const PER_PAGE = 20;

const column = createDataTableColumnHelper<CouponForStaff>();

function useColumns() {
    const { t } = useTranslation('customers');
    return useMemo(
        () => [
            column.accessor('coupon.code', {
                header: t('coupons.columns.code'),
            }),
            column.accessor('discount', {
                header: t('coupons.columns.discount'),
            }),
            column.display({
                cell: ({ row: { original } }) =>
                    original.coupon.conditions.timesInTotal === null
                        ? original.used
                        : `${original.used} / ${original.coupon.conditions.timesInTotal}`,
                header: t('coupons.columns.used'),
                id: 'used',
            }),
            column.display({
                cell: ({ row }) => dateText(row.original.madeAt),
                header: t('coupons.columns.madeAt'),
                id: 'madeAt',
            }),
            column.display({
                cell: ({ row }) =>
                    row.original.coupon.endsOn &&
                    dayText(row.original.coupon.endsOn),
                header: t('coupons.columns.endsOn'),
                id: 'endsOn',
            }),
            column.display({
                cell: ({ row }) => {
                    const cents = row.original.coupon.conditions.minimumCents;
                    return cents === null ? null : euroText(cents);
                },
                header: t('coupons.columns.minimum'),
                id: 'minimum',
            }),
            column.display({
                cell: ({ row }) => row.original.conditions.join(' '),
                header: t('coupons.columns.conditions'),
                id: 'conditions',
                maxSize: 360,
            }),
            column.display({
                cell: ({ row }) => (
                    <StatusBadge color={STATE_COLORS[row.original.state]}>
                        {t(`coupons.states.${row.original.state}`)}
                    </StatusBadge>
                ),
                header: t('coupons.columns.state'),
                id: 'state',
            }),
        ],
        [t],
    );
}

function CouponTable() {
    const { t } = useTranslation('customers');
    const navigate = useNavigate();
    const [page, setPage] = useState(1);
    const [state, setState] = useState<CouponState | null>(CouponState.Active);
    const [words, setWords] = useState('');
    const { data, isError, isPending, refetch } = useCoupons({
        page,
        state,
        words,
    });
    const open = (id: string): void =>
        void navigate(`/promotions/${encodeURIComponent(id)}`);
    const instance = useDataTable({
        autoResetPageIndex: false,
        columns: useColumns(),
        data: data?.coupons ?? [],
        getRowId: ({ id }) => id,
        isLoading: isPending,
        onRowClick: (_event, { id }) => open(id),
        pagination: {
            onPaginationChange: ({ pageIndex }) => setPage(pageIndex + 1),
            state: { pageIndex: page - 1, pageSize: PER_PAGE },
        },
        rowCount: data?.total ?? 0,
        search: {
            onSearchChange: (next) => {
                setWords(next);
                setPage(1);
            },
            state: words,
        },
    });

    function choose(next: string): void {
        setState(
            Object.values(CouponState).find((one) => one === next) ?? null,
        );
        setPage(1);
    }

    return (
        <Container className="p-0">
            <div className="flex items-center justify-between gap-x-4 px-6 py-4">
                <Heading>{t('coupons.title')}</Heading>
                <CouponDrawer onSaved={open}>
                    <Button size="small">{t('coupons.make')}</Button>
                </CouponDrawer>
            </div>
            {isError ? (
                <Fault onRetry={() => void refetch()} />
            ) : (
                <DataTable instance={instance}>
                    <DataTable.Toolbar className="flex flex-col items-start justify-between gap-2 md:flex-row md:items-center">
                        <div className="w-56">
                            <Select
                                onValueChange={choose}
                                size="small"
                                value={state ?? ALL}
                            >
                                <Select.Trigger
                                    aria-label={t('coupons.filter')}
                                >
                                    <Select.Value />
                                </Select.Trigger>
                                <Select.Content>
                                    <Select.Item value={ALL}>
                                        {t('coupons.all')}
                                    </Select.Item>
                                    {Object.values(CouponState).map((one) => (
                                        <Select.Item key={one} value={one}>
                                            {one === CouponState.Active
                                                ? t('coupons.onlyActive')
                                                : t(`coupons.states.${one}`)}
                                        </Select.Item>
                                    ))}
                                </Select.Content>
                            </Select>
                        </div>
                        <DataTable.Search
                            placeholder={t('coupons.searchCode')}
                        />
                    </DataTable.Toolbar>
                    <DataTable.Table
                        emptyState={{
                            empty: { heading: t('coupons.none') },
                            filtered: { heading: t('coupons.none') },
                        }}
                    />
                    <DataTable.Pagination
                        translations={{
                            next: t('pages.next'),
                            of: t('pages.between'),
                            pages: t('pages.pages'),
                            prev: t('pages.previous'),
                            results: t('pages.results'),
                        }}
                    />
                </DataTable>
            )}
        </Container>
    );
}

export default function CouponList() {
    return (
        <OwnerOnly>
            <CouponTable />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'coupon-list',
    zone: 'promotion.list',
});
