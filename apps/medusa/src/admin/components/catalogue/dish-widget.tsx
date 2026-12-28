import type { AdminProduct } from '@medusajs/framework/types';
import { Container, Heading } from '@medusajs/ui';
import { DishUnit } from '@minomarkt/shared/values/catalogue';
import type { ReactNode } from 'react';
import type { FieldValues } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { NotRead } from '~/admin/components/not-read';
import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';
import type { DishVersion } from '~/workflows/catalogue/version-shapes';

import { dishAddress, useCatalogueSave, useDish } from './catalogue-client';
import { FormSection } from './form-section';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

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

function LoadedDish({ children, product: { id }, title }: DishWidgetProps) {
    const query = useDish(id);
    const { data: dish } = query;

    if (dish !== undefined) {
        return children(dish);
    }
    return (
        <Container className="flex flex-col items-start gap-y-4">
            <Heading level="h2">{title}</Heading>
            <NotRead query={query} />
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
            onSave={(_, change) =>
                save({
                    address: dishAddress(id),
                    body: { change, version },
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
