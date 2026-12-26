import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import {
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import { CountedTextField } from '../components/catalogue/form-fields.tsx';

const SHOWN_BY_GOOGLE = { description: 160, title: 60 } as const;

function GoogleForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { details } = dish.dish;
    return (
        <DishForm
            dish={dish}
            explanation={t('dishParts.google.explanation')}
            title={t('dishParts.google.title')}
            values={{
                details: {
                    search_description: details?.search_description ?? null,
                    search_title: details?.search_title ?? null,
                },
            }}
        >
            <CountedTextField
                longest={SHOWN_BY_GOOGLE.title}
                name="details.search_title"
            />
            <CountedTextField
                longest={SHOWN_BY_GOOGLE.description}
                name="details.search_description"
            />
            <Text className="text-ui-fg-subtle" size="small">
                {t('dishParts.google.number', { number: dish.googleId })}
            </Text>
        </DishForm>
    );
}

export default function DishGoogle({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dishParts.google.title')}>
            {(dish) => <GoogleForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-google',
    zone: 'product.details',
});
