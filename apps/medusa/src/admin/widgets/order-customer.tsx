import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminOrder, DetailWidgetProps } from '@medusajs/framework/types';
import { Badge, Copy, Text } from '@medusajs/ui';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { SOURCE_NAMES } from '@minomarkt/emails/lib/names';
import { foreignLanguageName } from '@minomarkt/shared/format';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Fact, OrderSection } from '~/admin/components/orders/order-section';

const BETWEEN = ' · ';

function Reachable({
    href,
    others,
    text,
    value,
}: {
    readonly href: string;
    readonly others: string;
    readonly text: string;
    readonly value: string;
}) {
    const { t } = useTranslation('orders');
    return (
        <div>
            <div className="flex items-center gap-x-2">
                <Text size="small">{value}</Text>
                <Copy content={value} />
                <a className="txt-small underline" href={`${href}:${value}`}>
                    {text}
                </a>
            </div>
            <Link
                className="txt-small text-ui-fg-interactive"
                to={`/orders?${new URLSearchParams({ words: value })}`}
            >
                {t('order.others', { what: others })}
            </Link>
        </div>
    );
}

function Customer({ order }: { readonly order: OrderForStaff }) {
    const { t } = useTranslation('orders');
    const {
        allergensToAvoid,
        collector,
        contact: { email, firstName, lastName, phone },
        customerId,
        endedAt,
        enteredBy,
        getsMessages,
        language,
        marketingRefused,
        origin,
    } = order;
    const languageName = foreignLanguageName(language);
    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">
                    <bdi>
                        {`${firstName} ${lastName}`.trim() || t('order.erased')}
                    </bdi>
                </Text>
                {marketingRefused && (
                    <Badge size="2xsmall">{t('order.marketingRefused')}</Badge>
                )}
            </div>
            {allergensToAvoid.length > 0 && (
                <Text size="small" weight="plus">
                    {t('order.avoids', {
                        names: allergensToAvoid
                            .map(({ name }) => name)
                            .join(', '),
                    })}
                </Text>
            )}
            {phone !== '' && (
                <Reachable
                    href="tel"
                    others={t('order.othersPhone')}
                    text={t('order.call')}
                    value={phone}
                />
            )}
            {email === null ? (
                <Text size="small">{t('order.noEmail')}</Text>
            ) : (
                <Reachable
                    href="mailto"
                    others={t('order.othersEmail')}
                    text={t('order.mail')}
                    value={email}
                />
            )}
            {!getsMessages && endedAt === null && (
                <Text size="small" weight="plus">
                    {t('order.noMessages')}
                </Text>
            )}
            {customerId === null ? (
                <Text size="small">{t('order.guest')}</Text>
            ) : (
                <Link
                    className="txt-small text-ui-fg-interactive"
                    to={`/customers/${customerId}`}
                >
                    {t('order.customerSide')}
                </Link>
            )}
            <dl className="flex flex-col gap-y-1">
                {languageName !== null && (
                    <Fact label={t('order.language')}>{languageName}</Fact>
                )}
                {collector !== null && (
                    <Fact label={t('order.collector')}>
                        {[fromPerson(collector.name), collector.phone]
                            .filter(Boolean)
                            .join(BETWEEN)}
                    </Fact>
                )}
                <Fact label={t('order.origin')}>
                    {[SOURCE_NAMES[origin.source], origin.detail]
                        .filter(Boolean)
                        .join(BETWEEN)}
                </Fact>
            </dl>
            {enteredBy !== null && (
                <Text size="small">
                    {t('order.enteredBy', { person: enteredBy.name })}
                </Text>
            )}
        </>
    );
}

export default function OrderCustomer({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    return (
        <OrderSection orderId={id} title="customer">
            {(order) => <Customer order={order} />}
        </OrderSection>
    );
}

export const config = defineWidgetConfig({
    id: 'order-customer',
    zone: 'order.details.side',
});
