import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DishForm, DishWidget } from '~/admin/components/catalogue/dish-widget';
import { PhotoChoice } from '~/admin/components/catalogue/photo-choice';
import { useField } from '~/admin/components/field-place';
import { ChosenPhoto } from '~/workflows/catalogue/schemas';

const FIELD = 'photos';

const Photos = z.array(ChosenPhoto);

function PhotosField() {
    const { onChange, value } = useField(FIELD);
    return <PhotoChoice onChange={onChange} photos={Photos.parse(value)} />;
}

export default function DishPhotos({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    const title = t('fields.photos.label');
    return (
        <DishWidget product={data} title={title}>
            {(dish) => (
                <DishForm
                    dish={dish}
                    explanation={t('dishParts.photos')}
                    title={title}
                    values={{ [FIELD]: dish.dish.photos }}
                >
                    <PhotosField />
                </DishForm>
            )}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-photos',
    zone: 'product.details',
});
