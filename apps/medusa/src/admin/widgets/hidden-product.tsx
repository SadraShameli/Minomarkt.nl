import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Container, Heading, Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { HiddenProduct as Hidden } from '~/lib/hidden-products';

const HIDDEN = Object.values(Hidden);

export default function HiddenProduct({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    const handle = HIDDEN.find((one) => one === data.handle);
    return handle === undefined ? null : (
        <Container className="flex flex-col gap-y-1">
            <Heading level="h2">{t('hiddenProduct.title')}</Heading>
            <Text size="small">{t(`hiddenProduct.${handle}`)}</Text>
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'hidden-product',
    zone: 'product.details',
});
