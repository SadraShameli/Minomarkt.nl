import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPriceList,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Container, Heading, Text } from '@medusajs/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { DishPriceHistory } from '../../workflows/catalogue/offer-shapes.ts';
import { usePriceHistory } from '../components/catalogue/offer-client.ts';
import { euroText } from '../components/customers/texts.ts';
import { momentText } from '../lib/moment-text.ts';

const FIRST_SHOWN = 5;

type EarlierPrice = DishPriceHistory['prices'][number];

function PriceLine({ from, offerCents, priceCents, to }: EarlierPrice) {
    const { t } = useTranslation('catalogue');
    const price = euroText(priceCents);
    return (
        <li>
            <Text size="small">
                {offerCents === null
                    ? t('priceHistory.price', { price })
                    : t('priceHistory.offer', {
                          offer: euroText(offerCents),
                          price,
                      })}
            </Text>
            <Text className="text-ui-fg-subtle" size="small">
                {to === null
                    ? t('priceHistory.from', { from: momentText(from) })
                    : t('priceHistory.fromTo', {
                          from: momentText(from),
                          to: momentText(to),
                      })}
            </Text>
        </li>
    );
}

function DishPrices({ dish, prices }: DishPriceHistory) {
    const [isWhole, setIsWhole] = useState(false);
    const { t } = useTranslation('catalogue');
    const shown = isWhole ? prices : prices.slice(0, FIRST_SHOWN);
    return (
        <section aria-label={dish.name} className="px-6 py-4">
            <Text size="small" weight="plus">
                {dish.name}
            </Text>
            <ul className="mt-2 flex flex-col gap-y-2">
                {shown.map((price) => (
                    <PriceLine key={price.id} {...price} />
                ))}
            </ul>
            {shown.length < prices.length && (
                <Button
                    className="mt-2"
                    onClick={() => setIsWhole(true)}
                    size="small"
                    type="button"
                    variant="transparent"
                >
                    {t('priceHistory.all', { count: prices.length })}
                </Button>
            )}
        </section>
    );
}

export default function OfferHistory({
    data: { id },
}: DetailWidgetProps<AdminPriceList>) {
    const { t } = useTranslation('catalogue');
    const { data, isError } = usePriceHistory(id);
    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading level="h2">{t('priceHistory.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('priceHistory.explanation')}
                </Text>
            </div>
            {data === undefined && (
                <Text className="px-6 py-4" size="small">
                    {t(isError ? 'form.failed' : 'form.wait')}
                </Text>
            )}
            {data?.length === 0 && (
                <Text className="px-6 py-4" size="small">
                    {t('offerList.empty')}
                </Text>
            )}
            {data?.map((history) => (
                <DishPrices key={history.dish.id} {...history} />
            ))}
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'offer-history',
    zone: 'price_list.details.side',
});
