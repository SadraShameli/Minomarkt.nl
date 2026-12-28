import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DishForm, DishWidget } from '~/admin/components/catalogue/dish-widget';
import { TermChoice } from '~/admin/components/catalogue/term-choice';
import { useField } from '~/admin/components/field-place';
import { ChoiceField } from '~/admin/components/fields';
import { FieldFrame } from '~/admin/components/settings/field-frame';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';

const Ids = z.array(Id);

function TermsField({ kind }: { readonly kind: TermKind }) {
    const { t } = useTranslation('catalogue');
    const { frame, onChange, value } = useField('term_ids');
    return (
        <FieldFrame {...frame} label={t(`dishParts.terms.${kind}`)}>
            {(control) => (
                <TermChoice
                    control={control}
                    kind={kind}
                    onChange={onChange}
                    termIds={Ids.parse(value)}
                />
            )}
        </FieldFrame>
    );
}

function TermsForm({ dish }: { readonly dish: DishForStaff }) {
    const { t } = useTranslation('catalogue');
    const { details, term_ids } = dish.dish;
    return (
        <DishForm
            dish={dish}
            title={t('fields.term_ids.label')}
            values={{
                details: { packaged: details?.packaged ?? null },
                term_ids,
            }}
        >
            {Object.values(TermKind).map((kind) => (
                <TermsField key={kind} kind={kind} />
            ))}
            <ChoiceField
                choices={[
                    { label: t('dishParts.packaged.yes'), value: true },
                    { label: t('dishParts.packaged.no'), value: false },
                    { label: t('dishParts.packaged.category'), value: null },
                ]}
                name="details.packaged"
            />
        </DishForm>
    );
}

export default function DishTerms({ data }: DetailWidgetProps<AdminProduct>) {
    const { t } = useTranslation('catalogue');
    return (
        <DishWidget product={data} title={t('fields.term_ids.label')}>
            {(dish) => <TermsForm dish={dish} />}
        </DishWidget>
    );
}

export const config = defineWidgetConfig({
    id: 'dish-terms',
    zone: 'product.details',
});
