import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProduct,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import { Id } from '@minomarkt/shared/shapes/basics';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DishForm, DishWidget } from '~/admin/components/catalogue/dish-widget';
import { TermChoice } from '~/admin/components/catalogue/term-choice';
import { useField } from '~/admin/components/field-place';
import { ChoiceField, SwitchField } from '~/admin/components/fields';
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

function LastCheck({ checkedBy, dish }: DishForStaff) {
    const { t } = useTranslation('catalogue');
    const checkedAt = dish.details?.allergens_checked_at ?? null;
    if (checkedAt === null) {
        return null;
    }
    const moment = momentText(checkedAt);
    return (
        <Text className="text-ui-fg-subtle" size="small">
            {checkedBy === null
                ? t('dishParts.checked', { moment })
                : t('dishParts.checkedBy', { moment, name: checkedBy.name })}
        </Text>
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
                allergens_checked:
                    (details?.allergens_checked_at ?? null) !== null,
                details: { packaged: details?.packaged ?? null },
                term_ids,
            }}
        >
            {Object.values(TermKind).map((kind) => (
                <TermsField key={kind} kind={kind} />
            ))}
            <div className="flex flex-col gap-y-2">
                <SwitchField name="allergens_checked" />
                <LastCheck {...dish} />
            </div>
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
