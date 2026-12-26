import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPromotion,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Text } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '../components/access/owner-only.tsx';
import { Block, Fault, Line } from '../components/customers/block.tsx';
import { Pages } from '../components/customers/pages.tsx';
import { euroText } from '../components/customers/texts.ts';
import { useCoupon } from '../lib/coupons/api.ts';
import { momentText } from '../lib/moment-text.ts';

const PER_PAGE = 20;

function Uses({ id }: { readonly id: string }) {
    const { t } = useTranslation('customers');
    const [page, setPage] = useState(1);
    const { data, isError, isPending, refetch } = useCoupon(id, page);
    const limit = data?.coupon.conditions.timesInTotal ?? null;
    return (
        <Block title={t('coupons.use.title')}>
            {isPending && <Line>{t('loading')}</Line>}
            {isError && <Fault onRetry={() => void refetch()} />}
            {data && (
                <>
                    <Line>
                        {limit === null
                            ? t('coupons.use.count', { count: data.used })
                            : t('coupons.use.countOf', {
                                  count: data.used,
                                  limit,
                              })}
                    </Line>
                    <ul className="divide-y">
                        {data.uses.map((use) => (
                            <li className="px-6 py-4" key={use.id}>
                                <Text size="small">
                                    {use.order ? (
                                        <Link to={`/orders/${use.order.id}`}>
                                            #{use.order.number}
                                        </Link>
                                    ) : (
                                        t('coupons.use.noOrder')
                                    )}
                                    {use.order &&
                                        ` · ${euroText(use.discountCents)}`}
                                    {` · ${t(`coupons.use.states.${use.state}`)}`}
                                </Text>
                                <Text
                                    className="text-ui-fg-subtle"
                                    size="small"
                                >
                                    {momentText(use.at)}
                                </Text>
                            </li>
                        ))}
                    </ul>
                    <Pages
                        onPage={setPage}
                        page={page}
                        perPage={PER_PAGE}
                        total={data.usesTotal}
                    />
                </>
            )}
        </Block>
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
