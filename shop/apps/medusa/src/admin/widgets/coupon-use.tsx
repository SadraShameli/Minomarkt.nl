import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPromotion,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Container, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '../components/access/owner-only.tsx';
import {
    COUPONS_KEY,
    type OpenedCoupon,
    readCoupon,
} from '../components/coupons/read-coupons.ts';

const PER_PAGE = 20;

function UseRow({
    use: { at, discountCents, order, state },
}: {
    readonly use: OpenedCoupon['uses'][number];
}) {
    const { t } = useTranslation('coupons');
    return (
        <li className="flex items-start justify-between gap-4 border-t px-6 py-3">
            <div>
                <Text size="small" weight="plus">
                    {order === null ? (
                        t('use.notOrdered')
                    ) : (
                        <Link to={`/orders/${encodeURIComponent(order.id)}`}>
                            {t('use.order', { number: order.number })}
                        </Link>
                    )}
                </Text>
                <Text className="text-ui-fg-subtle" size="small">
                    {momentText(at)}
                </Text>
            </div>
            <div className="text-right">
                <Text size="small">
                    {order === null ? '–' : amountText(discountCents)}
                </Text>
                <Text className="text-ui-fg-subtle" size="small">
                    {t(`use.states.${state}`)}
                </Text>
            </div>
        </li>
    );
}

function Uses({ id }: { readonly id: string }) {
    const { t } = useTranslation('coupons');
    const [page, setPage] = useState(1);
    const {
        data: coupon,
        isError,
        refetch,
    } = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () => readCoupon(id, page),
        queryKey: [...COUPONS_KEY, id, page],
    });

    if (isError) {
        return (
            <Container className="flex flex-col items-start gap-y-4">
                <Text>{t('failed')}</Text>
                <Button onClick={() => void refetch()} variant="secondary">
                    {t('retry')}
                </Button>
            </Container>
        );
    }
    if (coupon === undefined) {
        return null;
    }
    const pages = Math.max(1, Math.ceil(coupon.usesTotal / PER_PAGE));
    return (
        <Container className="p-0">
            <Heading className="px-6 py-4" level="h2">
                {t('use.title')}
            </Heading>
            {coupon.uses.length === 0 ? (
                <Text className="px-6 pb-4" size="small">
                    {t('use.empty')}
                </Text>
            ) : (
                <ul>
                    {coupon.uses.map((use) => (
                        <UseRow key={use.id} use={use} />
                    ))}
                </ul>
            )}
            {pages > 1 && (
                <div className="flex items-center justify-between gap-2 border-t px-6 py-3">
                    <Button
                        disabled={page <= 1}
                        onClick={() => setPage(page - 1)}
                        size="small"
                        variant="secondary"
                    >
                        {t('pages.prev')}
                    </Button>
                    <Text size="small">
                        {page} {t('pages.of')} {pages}
                    </Text>
                    <Button
                        disabled={page >= pages}
                        onClick={() => setPage(page + 1)}
                        size="small"
                        variant="secondary"
                    >
                        {t('pages.next')}
                    </Button>
                </div>
            )}
        </Container>
    );
}

export default function CouponUse({
    data: { id },
}: DetailWidgetProps<AdminPromotion>) {
    return (
        <OwnerOnly>
            <Uses id={id} />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'coupon-use',
    zone: 'promotion.details.side',
});
