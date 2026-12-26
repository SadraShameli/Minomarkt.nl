import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DishChoice } from '../components/catalogue/dish-choice.tsx';
import {
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import { useCatalogueField } from '../components/catalogue/form-fields.tsx';

const Ids = z.array(Id);

function ExtrasField({
    id,
    label,
}: {
    readonly id: string;
    readonly label: string;
}) {
    const { onChange, value } = useCatalogueField('details.extras');
    return (
        <DishChoice
            dishIds={Ids.parse(value)}
            label={label}
            onChange={onChange}
            withoutId={id}
        />
    );
}

export default function DishExtras({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    const title = t('fields.details.extras.label');
    return (
        <DishWidget product={data} title={title}>
            {(dish) => (
                <DishForm
                    dish={dish}
                    explanation={t('fields.details.extras.hint')}
                    title={title}
                    values={{
                        details: { extras: dish.dish.details?.extras ?? [] },
                    }}
                >
                    <ExtrasField id={dish.id} label={title} />
                </DishForm>
            )}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-extras',
    zone: 'product.details',
});
