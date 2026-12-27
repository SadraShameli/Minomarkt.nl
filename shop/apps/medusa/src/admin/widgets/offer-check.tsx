import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminPriceList,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Container, Heading, Table, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
    type OfferForOwner,
    OfferState,
} from '../../workflows/catalogue/offer-shapes.ts';
import { useOffersOfList } from '../components/catalogue/offer-client.ts';

const COLUMNS = ['dish', 'price', 'offer', 'saving', 'was'] as const;

function WasPrice({ state, wasCents, whyNoWasPrice }: OfferForOwner) {
    const { t } = useTranslation('catalogue');
    if (state === OfferState.Ended) {
        return t('offerList.over');
    }
    return wasCents === null
        ? t(`offerList.noWas.${whyNoWasPrice}`)
        : amountText(wasCents);
}

function OfferRow({ offer }: { readonly offer: OfferForOwner }) {
    const { t } = useTranslation('catalogue');
    const { dish, offerCents, priceCents } = offer;
    return (
        <Table.Row>
            <Table.Cell className="py-2">
                <Link to={`/products/${dish.id}`}>{dish.name}</Link>
            </Table.Cell>
            <Table.Cell>
                {priceCents === null
                    ? t('offerList.noPrice')
                    : amountText(priceCents)}
            </Table.Cell>
            <Table.Cell>{amountText(offerCents)}</Table.Cell>
            <Table.Cell>
                {priceCents === null || priceCents <= offerCents
                    ? t('offerList.noSaving')
                    : amountText(priceCents - offerCents)}
            </Table.Cell>
            <Table.Cell className="min-w-48 py-2">
                <WasPrice {...offer} />
            </Table.Cell>
        </Table.Row>
    );
}

function Offers({ offers }: { readonly offers: readonly OfferForOwner[] }) {
    const { t } = useTranslation('catalogue');
    return offers.length === 0 ? (
        <Text className="px-6 py-4" size="small">
            {t('offerList.empty')}
        </Text>
    ) : (
        <div className="overflow-x-auto">
            <Table>
                <Table.Header>
                    <Table.Row>
                        {COLUMNS.map((name) => (
                            <Table.HeaderCell key={name}>
                                {t(`offerList.columns.${name}`)}
                            </Table.HeaderCell>
                        ))}
                    </Table.Row>
                </Table.Header>
                <Table.Body>
                    {offers.map((offer) => (
                        <OfferRow key={offer.id} offer={offer} />
                    ))}
                </Table.Body>
            </Table>
        </div>
    );
}

export default function OfferCheck({
    data: { id },
}: DetailWidgetProps<AdminPriceList>) {
    const { t } = useTranslation('catalogue');
    const { data, isError } = useOffersOfList(id);
    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading level="h2">{t('offerList.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('offerList.explanation')}
                </Text>
            </div>
            {data === undefined ? (
                <Text className="px-6 py-4" size="small">
                    {t(isError ? 'form.failed' : 'form.wait')}
                </Text>
            ) : (
                <Offers offers={data} />
            )}
            <Text className="px-6 py-4" size="small">
                {t('offerList.refused')}
            </Text>
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'offer-check',
    zone: 'price_list.details',
});
