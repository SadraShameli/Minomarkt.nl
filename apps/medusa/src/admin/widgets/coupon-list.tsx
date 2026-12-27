import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { DataTable } from '@medusajs/dashboard/components';
import { Container, createDataTableColumnHelper, Text } from '@medusajs/ui';
import { dateText, dayText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { CouponState } from '~/workflows/customers/coupon-state';

import { OwnerOnly } from '../components/access/owner-only.tsx';
import { CouponDrawer } from '../components/coupons/form.tsx';
import {
    type CouponForStaff,
    COUPONS_KEY,
    readCoupons,
} from '../components/coupons/read-coupons.ts';
import { CouponStateBadge } from '../components/coupons/state-badge.tsx';
import { Choice } from '../components/filters.tsx';
import { NotRead } from '../components/not-read.tsx';
import { useQuestion } from '../components/reports/use-question.ts';
import { askedOf, FIRST_PAGE, PER_PAGE } from '../lib/list-question.ts';

const column = createDataTableColumnHelper<CouponForStaff>();

function pageOf(id: string): string {
    return `/promotions/${encodeURIComponent(id)}`;
}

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
    const { asked, change, valueOf } = useQuestion();
    const [isMaking, setIsMaking] = useState(false);
    const columns = useColumns();
    const question = askedOf(asked);
    const query = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () => readCoupons(question),
        queryKey: [...COUPONS_KEY, 'list', question.toString()],
    });
    const { data, isError, isPending } = query;
    const empty = isError
        ? { custom: <NotRead className="px-6 py-4" query={query} /> }
        : { heading: t('empty') };

    return (
        <Container className="p-0">
            <DataTable
                action={{
                    label: t('actions.make'),
                    onClick: () => setIsMaking(true),
                }}
                columns={columns}
                data={data?.coupons}
                emptyState={{ empty, filtered: empty }}
                filterBarContent={
                    <Choice
                        all={t('filters.all')}
                        choices={Object.values(CouponState).map((state) => [
                            state,
                            t(`filters.states.${state}`),
                        ])}
                        hidesLabel
                        label={t('filters.state')}
                        onChange={(state) =>
                            change({ ...FIRST_PAGE, state })
                        }
                        value={valueOf('state')}
                    />
                }
                getRowId={({ id }) => id}
                heading={t('title')}
                isLoading={isPending}
                pageSize={PER_PAGE}
                rowCount={data?.total}
                rowHref={({ id }) => pageOf(id)}
            />
            <CouponDrawer
                coupon={null}
                isOpen={isMaking}
                onClose={() => setIsMaking(false)}
                onSaved={(id) => void navigate(pageOf(id))}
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
