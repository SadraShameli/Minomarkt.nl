import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { PRODUCT_STATUS } from '../../workflows/catalogue/product-status.ts';
import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import {
    detailsOf,
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import {
    ChoiceField,
    MomentField,
    NumberField,
    SwitchField,
} from '../components/catalogue/form-fields.tsx';
import { PreviewButton } from '../components/catalogue/preview-button.tsx';

function PlannedMoment() {
    const status: unknown = useWatch({ name: 'status' });
    return status === PRODUCT_STATUS.Published ? null : (
        <MomentField name="details.publish_at" />
    );
}

function VisibilityForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { hidden, position, publish_at } = detailsOf(dish);
    return (
        <DishForm
            dish={dish}
            title={t('dish.showing.title')}
            values={{
                details: { hidden, position, publish_at },
                status: dish.dish.status,
            }}
        >
            <ChoiceField
                choices={[PRODUCT_STATUS.Draft, PRODUCT_STATUS.Published].map(
                    (value) => ({
                        label: t(`dish.showing.states.${value}`),
                        value,
                    }),
                )}
                name="status"
            />
            <PlannedMoment />
            <SwitchField name="details.hidden" />
            <NumberField name="details.position" />
            <PreviewButton productId={dish.id} />
        </DishForm>
    );
}

export default function DishVisibility({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dish.showing.title')}>
            {(dish) => <VisibilityForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-visibility',
    zone: 'product.details.side',
});
