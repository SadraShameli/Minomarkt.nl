import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { useTranslation } from 'react-i18next';

import { DishChoicesForm } from '~/admin/components/catalogue/dish-choices-form';
import { DishWidget } from '~/admin/components/catalogue/dish-widget';

export default function DishChoices({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dishChoices.title')}>
            {(dish) => <DishChoicesForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-choices',
    zone: 'product.details',
});
