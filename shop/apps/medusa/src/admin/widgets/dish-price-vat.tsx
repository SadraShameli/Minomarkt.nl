import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { amountText } from '@minomarkt/emails/lib/dutch';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { useTranslation } from 'react-i18next';

import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import { DEPOSITS_IN_CENTS } from '../../workflows/catalogue/schemas.ts';
import {
    detailsOf,
    DishForm,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import {
    ChoiceField,
    NumberField,
    TextField,
} from '../components/catalogue/form-fields.tsx';

function PriceForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { price_cents, product_number, vat_class } = dish.dish;
    const { deposit_cents, unit } = detailsOf(dish);
    return (
        <DishForm
            dish={dish}
            title={t('dish.price.title')}
            values={{
                details: { deposit_cents, unit },
                price_cents,
                product_number,
                vat_class,
            }}
        >
            <NumberField isPrice name="price_cents" />
            <ChoiceField
                choices={Object.values(DishUnit).map((value) => ({
                    label: t(`dish.price.units.${value}`),
                    value,
                }))}
                name="details.unit"
            />
            <ChoiceField
                choices={Object.values(VatClass).map((value) => ({
                    label: t(`dish.price.vat.${value}`),
                    value,
                }))}
                name="vat_class"
            />
            <ChoiceField
                choices={DEPOSITS_IN_CENTS.map((value) => ({
                    label:
                        value === 0
                            ? t('dish.price.noDeposit')
                            : amountText(value),
                    value,
                }))}
                name="details.deposit_cents"
            />
            <TextField name="product_number" />
        </DishForm>
    );
}

export default function DishPriceVat({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dish.price.title')}>
            {(dish) => <PriceForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-price-vat',
    zone: 'product.details.side',
});
