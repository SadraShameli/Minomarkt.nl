import type { AdminProduct } from '@medusajs/framework/types';
import { Button, Container, Heading, Text } from '@medusajs/ui';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import type { ReactNode } from 'react';
import type { FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { HiddenProduct, PACKAGE_TYPE } from '../../../lib/hidden-products.ts';
import type { DishForStaff } from '../../../workflows/catalogue/read/read-dishes.ts';
import type { DishVersion } from '../../../workflows/catalogue/version-shapes.ts';
import { OwnerOnly } from '../access/owner-only.tsx';
import { dishAddress, useCatalogueSave, useDish } from './catalogue-client.ts';
import { FormSection } from './form-section.tsx';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

type Fields = Readonly<Record<string, unknown>>;

type DishDetails = Pick<
    NonNullable<DishVersion['details']>,
    | 'deposit_cents'
    | 'hidden'
    | 'low_stock_at'
    | 'one_per_order'
    | 'order_until'
    | 'position'
    | 'preorder_day'
    | 'publish_at'
    | 'unit'
>;

const NEW_DETAILS: DishDetails = {
    deposit_cents: 0,
    hidden: false,
    low_stock_at: null,
    one_per_order: false,
    order_until: null,
    position: 0,
    preorder_day: null,
    publish_at: null,
    unit: DishUnit.Piece,
};

interface DishWidgetProps {
    readonly children: (dish: DishForStaff) => ReactNode;
    readonly product: AdminProduct;
    readonly title: string;
}

interface DishFormProps<Values extends FieldValues> {
    readonly children: ReactNode;
    readonly dish: DishForStaff;
    readonly explanation?: string;
    readonly title: string;
    readonly values: Values;
}

export function detailsOf({ dish }: DishForStaff): DishDetails {
    return dish.details ?? NEW_DETAILS;
}

function isFields(value: unknown): value is Fields {
    return (
        typeof value === 'object' && value !== null && !Array.isArray(value)
    );
}

export function changedIn(before: Fields, after: Fields): Fields {
    return Object.fromEntries(
        Object.entries(after).flatMap(([name, value]) => {
            const old = before[name];
            if (isFields(old) && isFields(value)) {
                const changed = changedIn(old, value);
                return Object.keys(changed).length > 0
                    ? [[name, changed]]
                    : [];
            }
            return value === old ? [] : [[name, value]];
        }),
    );
}

function LoadedDish({
    children,
    product: { id },
    title,
}: DishWidgetProps) {
    const { t } = useTranslation('catalogue');
    const { data: dish, isError, refetch } = useDish(id);

    if (dish !== undefined) {
        return children(dish);
    }
    return (
        <Container className="flex flex-col items-start gap-y-4">
            <Heading level="h2">{title}</Heading>
            <Text className="text-ui-fg-subtle" role="status" size="small">
                {t(isError ? 'form.failed' : 'form.wait')}
            </Text>
            {isError && (
                <Button
                    onClick={() => void refetch()}
                    size="small"
                    variant="secondary"
                >
                    {t('dish.retry')}
                </Button>
            )}
        </Container>
    );
}

export function DishWidget(props: DishWidgetProps) {
    const { handle, type } = props.product;
    return type?.value === PACKAGE_TYPE || HIDDEN.includes(handle) ? null : (
        <OwnerOnly>
            <LoadedDish {...props} />
        </OwnerOnly>
    );
}

export function DishForm<Values extends FieldValues>({
    children,
    dish: { id, version },
    explanation,
    title,
    values,
}: DishFormProps<Values>) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    return (
        <FormSection
            explanation={explanation}
            isSaving={isSaving}
            onSave={(typed) =>
                save({
                    address: dishAddress(id),
                    body: { change: changedIn(values, typed), version },
                    title: t('form.sure'),
                })
            }
            title={title}
            values={values}
        >
            {children}
        </FormSection>
    );
}
