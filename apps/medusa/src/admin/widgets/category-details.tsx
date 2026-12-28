import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProductCategory,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Container } from '@medusajs/ui';
import {
    CategoryKind,
    CategoryPlace,
} from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { readFromShop } from '~/admin/components/access/read-shop';
import {
    CATALOGUE_KEY,
    useCatalogueSave,
} from '~/admin/components/catalogue/catalogue-client';
import { FormSection } from '~/admin/components/catalogue/form-section';
import {
    ChoiceField,
    ChoicesField,
    CountedTextField,
    NumberField,
    TextField,
} from '~/admin/components/fields';
import { NotRead } from '~/admin/components/not-read';
import { PhotoField, toLinkedPhoto } from '~/admin/components/photo-field';
import { hasFailed } from '~/admin/lib/fresh';
import type { CategoryForOwner } from '~/workflows/catalogue/read/read-category';

const LONGEST_LINE = 255;

const GoogleLength = {
    Description: 160,
    Title: 60,
} as const;

const text = z.string().nullable();

const LinkedPhoto = z.object({ address: z.string(), photo_id: z.string() });

const Category: z.ZodType<CategoryForOwner> = z.object({
    category: z.object({
        hidden_places: z.array(z.enum(CategoryPlace)),
        home_name: text,
        home_position: z.number().int().nullable(),
        kind: z.enum(CategoryKind).nullable(),
        photo: LinkedPhoto.nullable(),
        search_description: text,
        search_title: text,
    }),
    state: z.string(),
});

function CategoryForm({
    id,
    name,
}: {
    readonly id: string;
    readonly name: string;
}) {
    const address = `/admin/shop/categories/${id}` as const;
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const query = useQuery({
        queryFn: () => readFromShop(address, Category),
        queryKey: [...CATALOGUE_KEY, 'category', id, name],
    });
    const { data } = query;

    if (hasFailed(query)) {
        return (
            <Container>
                <NotRead query={query} />
            </Container>
        );
    }
    if (data === undefined) {
        return null;
    }
    const { category, state } = data;
    return (
        <FormSection
            isSaving={isSaving}
            onSave={(typed) =>
                save({
                    address,
                    body: { ...typed, state },
                    title: t('form.sure'),
                })
            }
            title={t('category.title')}
            values={{ category }}
        >
            <PhotoField name="category.photo" toValue={toLinkedPhoto} />
            <ChoiceField
                choices={[
                    { label: t('category.noKind'), value: null },
                    ...Object.values(CategoryKind).map((kind) => ({
                        label: t(`category.kinds.${kind}`),
                        value: kind,
                    })),
                ]}
                name="category.kind"
            />
            <ChoicesField
                choices={Object.values(CategoryPlace)}
                name="category.hidden_places"
            />
            <TextField longest={LONGEST_LINE} name="category.home_name" />
            <NumberField name="category.home_position" />
            <CountedTextField
                longest={GoogleLength.Title}
                name="category.search_title"
            />
            <CountedTextField
                longest={GoogleLength.Description}
                name="category.search_description"
            />
        </FormSection>
    );
}

export default function CategoryDetails({
    data: { id, name },
}: DetailWidgetProps<AdminProductCategory>) {
    return (
        <OwnerOnly>
            <CategoryForm id={id} key={id} name={name} />
        </OwnerOnly>
    );
}

export const config = defineWidgetConfig({
    id: 'category-details',
    zone: 'product_category.details.side',
});
