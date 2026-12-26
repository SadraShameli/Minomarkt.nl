import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { useTranslation } from 'react-i18next';

import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import {
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import {
    LongTextField,
    SwitchField,
    TextField,
} from '../components/catalogue/form-fields.tsx';

const LONGEST_LINE = 255;

function TextsForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { details } = dish.dish;
    return (
        <DishForm
            dish={dish}
            explanation={t('dishParts.texts.explanation')}
            title={t('dishParts.texts.title')}
            values={{
                details: {
                    mail_note: details?.mail_note ?? null,
                    related_address: details?.related_address ?? null,
                    related_button: details?.related_button ?? null,
                    related_new_tab: details?.related_new_tab ?? false,
                    related_text: details?.related_text ?? null,
                    related_title: details?.related_title ?? null,
                    usage_text: details?.usage_text ?? null,
                },
            }}
        >
            <LongTextField name="details.usage_text" />
            <LongTextField name="details.mail_note" />
            <TextField longest={LONGEST_LINE} name="details.related_title" />
            <LongTextField name="details.related_text" />
            <TextField longest={LONGEST_LINE} name="details.related_button" />
            <TextField name="details.related_address" />
            <SwitchField name="details.related_new_tab" />
        </DishForm>
    );
}

export default function DishTexts({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dishParts.texts.title')}>
            {(dish) => <TextsForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-texts',
    zone: 'product.details',
});
