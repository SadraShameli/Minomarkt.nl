import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { ChosenPhoto } from '../../workflows/catalogue/schemas.ts';
import {
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import { useCatalogueField } from '../components/catalogue/form-fields.tsx';
import { PhotoChoice } from '../components/catalogue/photo-choice.tsx';

const FIELD = 'photos';

const Photos = z.array(ChosenPhoto);

function PhotosField() {
    const { onChange, value } = useCatalogueField(FIELD);
    return <PhotoChoice onChange={onChange} photos={Photos.parse(value)} />;
}

export default function DishPhotos({
    data,
}: DetailWidgetProps<AdminProduct>) {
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
