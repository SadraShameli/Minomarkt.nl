import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import {
    AvailabilitySwitch,
    DeliveryReminder,
    useAvailability,
} from '../components/catalogue/availability-switch.tsx';
import {
    dishAddress,
    useCatalogueSave,
} from '../components/catalogue/catalogue-client.ts';
import {
    changedIn,
    detailsOf,
    DishWidget,
} from '../components/catalogue/dish-widget.tsx';
import {
    NumberField,
    SwitchField,
} from '../components/catalogue/form-fields.tsx';
import { FormSection } from '../components/catalogue/form-section.tsx';

function OnOrOff({ dishId }: { readonly dishId: string }) {
    const { t } = useTranslation('catalogue');
    const { data, isError, refetch } = useAvailability({ id: dishId });
    const item = data?.found.find(({ id }) => id === dishId);

    if (isError) {
        return (
            <Text role="status" size="small">
                {t('dish.stock.failed')}
            </Text>
        );
    }
    return (
        data &&
        item && (
            <AvailabilitySwitch item={item} onRefused={() => void refetch()}>
                <DeliveryReminder address={data.deliveryUrl} />
            </AvailabilitySwitch>
        )
    );
}

function StockFacts({
    stock: { free, held },
}: Pick<DishForStaff, 'stock'>) {
    const { t } = useTranslation('catalogue');
    if (free === null || (held === 0 && free >= 0)) {
        return null;
    }
    return (
        <Text role="status" size="small">
            {t(free < 0 ? 'dish.stock.short' : 'dish.stock.held', {
                count: free < 0 ? -free : held,
                free,
            })}
        </Text>
    );
}

function StockForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const { low_stock_at, one_per_order } = detailsOf(dish);
    const values = {
        allow_backorder: dish.dish.allow_backorder,
        low_stock_at,
        number: dish.stock.number,
        one_per_order,
    };
    return (
        <FormSection
            isSaving={isSaving}
            onSave={(typed) =>
                save({
                    address: `${dishAddress(dish.id)}/stock`,
                    body: {
                        ...changedIn(values, typed),
                        seen_number: values.number,
                        version: dish.version,
                    },
                    title: t('form.sure'),
                })
            }
            title={t('dish.stock.title')}
            values={values}
        >
            <OnOrOff dishId={dish.id} />
            <NumberField name="number" />
            <StockFacts stock={dish.stock} />
            <NumberField
                name="low_stock_at"
                textName="details.low_stock_at"
            />
            <SwitchField name="one_per_order" />
            <SwitchField name="allow_backorder" />
        </FormSection>
    );
}

export default function DishStockAvailability({
    data,
}: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('dish.stock.title')}>
            {(dish) => <StockForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-stock-availability',
    zone: 'product.details',
});
