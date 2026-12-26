import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminProductCategory,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Button, Checkbox, Container, Label, Text } from '@medusajs/ui';
import {
    CategoryKind,
    CategoryPlace,
} from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import type { CategoryForOwner } from '../../workflows/catalogue/read/read-category.ts';
import { OwnerOnly } from '../components/access/owner-only.tsx';
import {
    CATALOGUE_KEY,
    readFromShop,
    useCatalogueSave,
    useSiteAddress,
} from '../components/catalogue/catalogue-client.ts';
import {
    ChoiceField,
    CountedTextField,
    CustomField,
    NumberField,
    TextField,
} from '../components/catalogue/form-fields.tsx';
import { FormSection } from '../components/catalogue/form-section.tsx';
import { PhotoButton } from '../components/catalogue/photo-choice.tsx';

const LONGEST_LINE = 255;

const GoogleLength = {
    Description: 160,
    Title: 60,
} as const;

const text = z.string().nullable();

const LinkedPhoto = z.object({ address: z.string(), photo_id: z.string() });
const Places = z.array(z.enum(CategoryPlace));

const Category: z.ZodType<CategoryForOwner> = z.object({
    category: z.object({
        hidden_places: Places,
        home_name: text,
        home_position: z.number().int().nullable(),
        kind: z.enum(CategoryKind).nullable(),
        photo: LinkedPhoto.nullable(),
        search_description: text,
        search_title: text,
    }),
    state: z.string(),
});

function PhotoField() {
    const onSite = useSiteAddress();
    const { t } = useTranslation('settings');
    return (
        <CustomField name="category.photo">
            {({ id, ...control }, value, onChange) => {
                const photo = LinkedPhoto.safeParse(value).data;
                return (
                    <div
                        {...control}
                        className="flex flex-wrap items-center gap-3"
                    >
                        {photo && (
                            <img
                                alt=""
                                className="size-16 rounded-lg object-contain"
                                src={onSite(photo.address)}
                            />
                        )}
                        <PhotoButton
                            id={id}
                            onChoose={(chosen) =>
                                onChange({
                                    address: chosen.address,
                                    photo_id: chosen.id,
                                })
                            }
                            onSite={onSite}
                        />
                        {photo && (
                            <Button
                                onClick={() => onChange(null)}
                                size="small"
                                type="button"
                                variant="transparent"
                            >
                                {t('photos.remove')}
                            </Button>
                        )}
                    </div>
                );
            }}
        </CustomField>
    );
}

function HiddenPlacesField() {
    const { t } = useTranslation('catalogue');
    return (
        <CustomField name="category.hidden_places">
            {({ id, ...control }, value, onChange) => {
                const hidden = Places.safeParse(value).data ?? [];
                return (
                    <div
                        {...control}
                        aria-label={t('fields.category.hidden_places.label')}
                        className="flex flex-col gap-y-2"
                        role="group"
                    >
                        {Object.values(CategoryPlace).map((place) => (
                            <div
                                className="flex items-start gap-x-2"
                                key={place}
                            >
                                <Checkbox
                                    checked={hidden.includes(place)}
                                    id={`${id}-${place}`}
                                    onCheckedChange={(isOn) =>
                                        onChange(
                                            Object.values(CategoryPlace).filter(
                                                (one) =>
                                                    one === place
                                                        ? isOn === true
                                                        : hidden.includes(one),
                                            ),
                                        )
                                    }
                                />
                                <Label
                                    htmlFor={`${id}-${place}`}
                                    size="small"
                                >
                                    {t(`category.places.${place}`)}
                                </Label>
                            </div>
                        ))}
                    </div>
                );
            }}
        </CustomField>
    );
}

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
    const { data, isError } = useQuery({
        queryFn: () => readFromShop(address, Category),
        queryKey: [...CATALOGUE_KEY, 'category', id, name],
    });

    if (isError) {
        return (
            <Container>
                <Text role="alert">{t('form.failed')}</Text>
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
            <PhotoField />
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
            <HiddenPlacesField />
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
