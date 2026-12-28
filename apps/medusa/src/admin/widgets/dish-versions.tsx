import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { useTranslation } from 'react-i18next';

import { DishWidget } from '~/admin/components/catalogue/dish-widget';
import { VersionList } from '~/admin/components/catalogue/version-list';

export default function DishVersions({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('versions.title')}>
            {({ id }) => <VersionList productId={id} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-versions',
    zone: 'product.details',
});
