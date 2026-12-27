import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { InlineTip } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import {
    detailsOf,
    DishForm,
    DishWidget,
} from '~/admin/components/catalogue/dish-widget';
import { MomentField, TextField } from '~/admin/components/fields';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';

function PreorderForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { order_until, preorder_day } = detailsOf(dish);
    return (
        <DishForm
            dish={dish}
            explanation={t('dish.preorder.explanation')}
            title={t('dish.preorder.title')}
            values={{ details: { order_until, preorder_day } }}
        >
            {preorder_day !== null && dish.stock.number === null && (
                <InlineTip
                    label={t('dish.preorder.noNumberTitle')}
                    role="status"
                    variant="warning"
                >
                    {t('dish.preorder.noNumber')}
                </InlineTip>
            )}
            <TextField name="details.preorder_day" type="date" />
            <MomentField name="details.order_until" />
        </DishForm>
    );
}

export default function DishPreorder({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dish.preorder.title')}>
            {(dish) => <PreorderForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-preorder',
    zone: 'product.details.side',
});
