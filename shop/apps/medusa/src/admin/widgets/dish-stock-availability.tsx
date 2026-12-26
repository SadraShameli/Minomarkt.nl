import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type { AdminProduct, DetailWidgetProps } from '@medusajs/framework/types';
import { Button, StatusBadge, Text } from '@medusajs/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import {
    Availability,
    type AvailabilityItem,
    AvailabilityState,
} from '../../workflows/catalogue/availability.ts';
import type { DishForStaff } from '../../workflows/catalogue/read/read-dishes.ts';
import {
    CATALOGUE_KEY,
    dishAddress,
    readFromShop,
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
import { momentText } from '../lib/moment-text.ts';

const AVAILABILITY = '/admin/shop/availability';

function SwitchButtons({
    deliveryUrl,
    item,
    onRefused,
}: {
    readonly deliveryUrl: string;
    readonly item: AvailabilityItem;
    readonly onRefused: () => void;
}) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const isOn = item.state === AvailabilityState.On;

    async function change(wanted: AvailabilityState): Promise<void> {
        const { isSaved } = await save({
            address: AVAILABILITY,
            body: { id: item.id, seen: item.state, wanted },
            title: t('form.sure'),
        });
        if (!isSaved) {
            onRefused();
        }
    }

    return (
        <div className="flex flex-col items-start gap-y-3">
            <StatusBadge color={isOn ? 'green' : 'orange'}>
                {t(`dish.stock.states.${item.state}`)}
            </StatusBadge>
            {item.offSince !== null && !isOn && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t(
                        item.offBy === null
                            ? 'dish.stock.offSince'
                            : 'dish.stock.offSinceBy',
                        {
                            moment: momentText(item.offSince),
                            name: item.offBy,
                        },
                    )}
                </Text>
            )}
            <div className="flex flex-wrap gap-2">
                {Object.values(AvailabilityState)
                    .filter((state) => state !== item.state)
                    .map((state) => (
                        <Button
                            disabled={isSaving}
                            key={state}
                            onClick={() => void change(state)}
                            size="small"
                            type="button"
                            variant="secondary"
                        >
                            {t(`dish.stock.actions.${state}`)}
                        </Button>
                    ))}
            </div>
            {!isOn && deliveryUrl !== '' && (
                <Text size="small">
                    {t('dish.stock.delivery')}{' '}
                    <a
                        className="text-ui-fg-interactive"
                        href={deliveryUrl}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        {t('dish.stock.openDelivery')}
                    </a>
                </Text>
            )}
        </div>
    );
}

function OnOrOff({ dishId }: { readonly dishId: string }) {
    const { t } = useTranslation('catalogue');
    const { data, isError, refetch } = useQuery({
        queryFn: () =>
            readFromShop(
                `${AVAILABILITY}?${new URLSearchParams({ id: dishId })}`,
                Availability,
            ),
        queryKey: [...CATALOGUE_KEY, 'availability', dishId],
    });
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
            <SwitchButtons
                deliveryUrl={data.deliveryUrl}
                item={item}
                onRefused={() => void refetch()}
            />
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
    zone: 'product.details.side',
});
