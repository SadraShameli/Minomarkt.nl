import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPromotion,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Container, Heading, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { momentText } from '@minomarkt/shared/format';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import {
    type OpenedCoupon,
    useCoupon,
} from '~/admin/components/coupons/read-coupons';
import { NotRead } from '~/admin/components/not-read';
import { Pages } from '~/admin/components/pages';
import { hasFailed } from '~/admin/lib/fresh';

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
    const query = useCoupon(id, page);
    const { data: coupon } = query;

    if (hasFailed(query)) {
        return (
            <Container>
                <NotRead query={query} />
            </Container>
        );
    }
    if (coupon === undefined) {
        return null;
    }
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
            <Pages
                onPage={setPage}
                page={page}
                perPage={PER_PAGE}
                total={coupon.usesTotal}
            />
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
