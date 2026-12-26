import { Badge, Button, Input } from '@medusajs/ui';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { PRODUCT_STATUS } from '../../../workflows/catalogue/product-status.ts';
import type { PackageForStaff } from '../../../workflows/catalogue/read/read-packages.ts';
import {
    type ChosenPhoto,
    PackageInput,
} from '../../../workflows/catalogue/schemas.ts';
import {
    useCatalogueSave,
    useDishes,
    useSiteAddress,
} from './catalogue-client.ts';
import type { ChangedValues } from './changed-values.ts';
import { DishChoice } from './dish-choice.tsx';
import {
    ChoiceField,
    CountedTextField,
    CustomField,
    LongTextField,
    MomentField,
    TextField,
} from './form-fields.tsx';
import { FormSection } from './form-section.tsx';
import {
    packageAddress,
    PackageItems,
    PACKAGES,
    SavedPackage,
} from './package-client.ts';
import { PackagePriceFields, type PriceValues } from './package-price.tsx';
import { PhotoButton, PhotoChoice } from './photo-choice.tsx';

const LONGEST_TITLE = 60;
const LONGEST_DESCRIPTION = 160;

const SquarePhoto = PackageInput.shape.square_photo;

interface PackageValues {
    readonly description: string | null;
    readonly handle: string | null;
    readonly items: PackageItems;
    readonly photos: readonly ChosenPhoto[];
    readonly price: PriceValues;
    readonly publish_at: string | null;
    readonly search_description: string | null;
    readonly search_title: string | null;
    readonly square_photo: {
        readonly address: string;
        readonly photo_id: string;
    } | null;
    readonly status: string;
    readonly subtitle: string | null;
    readonly title: string | null;
}

const NO_AMOUNTS = {
    discountCents: null,
    percentHundredths: null,
    priceCents: null,
} as const;

const NEW_PACKAGE: PackageValues = {
    description: null,
    handle: null,
    items: [],
    photos: [],
    price: { ...NO_AMOUNTS, rule: PriceRule.Sum },
    publish_at: null,
    search_description: null,
    search_title: null,
    square_photo: null,
    status: PRODUCT_STATUS.Draft,
    subtitle: null,
    title: null,
};

function onceEach(items: PackageItems): PackageItems {
    const amounts = new Map<string, number>();
    for (const { amount, product_id } of items) {
        amounts.set(product_id, (amounts.get(product_id) ?? 0) + amount);
    }
    return [...amounts].map(([product_id, amount]) => ({
        amount,
        product_id,
    }));
}

export function valuesOf({
    package: { description, details, handle, items, photos, status, title },
    price,
}: PackageForStaff): PackageValues {
    return {
        description,
        handle,
        items: onceEach(items),
        photos,
        price: { ...NO_AMOUNTS, ...price },
        publish_at: details?.publish_at ?? null,
        search_description: details?.search_description ?? null,
        search_title: details?.search_title ?? null,
        square_photo: details?.square_photo ?? null,
        status:
            status === PRODUCT_STATUS.Published
                ? PRODUCT_STATUS.Published
                : PRODUCT_STATUS.Draft,
        subtitle: details?.subtitle ?? null,
        title,
    };
}

interface AmountFieldProps {
    readonly amount: number;
    readonly name: string;
    readonly onAmount: (amount: number) => void;
}

function AmountField({ amount, name, onAmount }: AmountFieldProps) {
    const [typed, setTyped] = useState<string | null>(null);
    const { t } = useTranslation('catalogue');
    return (
        <Input
            aria-label={t('packages.amount', { name })}
            className="w-16"
            inputMode="numeric"
            onBlur={() => setTyped(null)}
            onChange={({ target }) => {
                const wanted = Number(target.value);
                setTyped(target.value);
                if (Number.isInteger(wanted) && wanted > 0) {
                    onAmount(wanted);
                }
            }}
            size="small"
            value={typed ?? String(amount)}
        />
    );
}

interface ItemsProps {
    readonly items: PackageItems;
    readonly onChange: (items: PackageItems) => void;
}

function Items({ items, onChange }: ItemsProps) {
    const { t } = useTranslation('catalogue');
    const { data: dishes = [] } = useDishes();
    return (
        <DishChoice
            dishIds={items.map(({ product_id }) => product_id)}
            label={t('packages.dishes')}
            onChange={(ids) =>
                onChange(
                    ids.map(
                        (id) =>
                            items.find(
                                ({ product_id }) => product_id === id,
                            ) ?? { amount: 1, product_id: id },
                    ),
                )
            }
        >
            {(id) => {
                const dish = dishes.find((one) => one.id === id);
                const item = items.find(({ product_id }) => product_id === id);
                return (
                    <>
                        {dish !== undefined &&
                            dish.status !== PRODUCT_STATUS.Published && (
                                <Badge color="orange" size="2xsmall">
                                    {t('packages.dishOff')}
                                </Badge>
                            )}
                        <AmountField
                            amount={item?.amount ?? 1}
                            name={dish?.name ?? t('dishes.gone')}
                            onAmount={(amount) =>
                                onChange(
                                    items.map((one) =>
                                        one.product_id === id
                                            ? { ...one, amount }
                                            : one,
                                    ),
                                )
                            }
                        />
                    </>
                );
            }}
        </DishChoice>
    );
}

function ItemsField() {
    return (
        <CustomField name="items">
            {(control, value, onChange) => (
                <div {...control}>
                    <Items
                        items={PackageItems.parse(value)}
                        onChange={onChange}
                    />
                </div>
            )}
        </CustomField>
    );
}

function PhotosField() {
    const photos = useWatch<PackageValues, 'photos'>({ name: 'photos' });
    return (
        <CustomField name="photos">
            {({ id, ...control }, _value, onChange) => (
                <div {...control}>
                    <PhotoChoice
                        id={id}
                        onChange={onChange}
                        photos={photos}
                    />
                </div>
            )}
        </CustomField>
    );
}

function SquarePhotoField() {
    const onSite = useSiteAddress();
    const { t } = useTranslation('settings');
    return (
        <CustomField name="square_photo">
            {({ id, ...control }, value, onChange) => {
                const photo = SquarePhoto.safeParse(value).data ?? null;
                return (
                    <div className="flex items-center gap-x-4" {...control}>
                        {photo !== null && (
                            <img
                                alt=""
                                className="size-16 rounded-lg object-cover"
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
                        {photo !== null && (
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

function StatusFields() {
    const { t } = useTranslation('catalogue');
    const status: unknown = useWatch({ name: 'status' });
    return (
        <>
            <ChoiceField
                choices={[PRODUCT_STATUS.Draft, PRODUCT_STATUS.Published].map(
                    (value) => ({
                        label: t(`packages.states.${value}`),
                        value,
                    }),
                )}
                name="status"
            />
            {status === PRODUCT_STATUS.Draft && (
                <MomentField name="publish_at" />
            )}
        </>
    );
}

interface PackageFormProps {
    readonly onSaved?: (id: string) => void;
    readonly stored: PackageForStaff | null;
}

export function PackageForm({ onSaved, stored }: PackageFormProps) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    async function send(
        { handle, status, ...typed }: PackageValues,
        change: ChangedValues<PackageValues>,
    ) {
        const outcome = await save(
            stored === null
                ? { address: PACKAGES, body: typed, title: t('form.sure') }
                : {
                      address: packageAddress(stored.id),
                      body: { change, version: stored.version },
                      title: t('form.sure'),
                  },
        );
        if (outcome.isSaved) {
            onSaved?.(SavedPackage.parse(outcome.answer).productId);
        }
        return outcome;
    }

    return (
        <FormSection<PackageValues>
            explanation={stored === null ? t('packages.newHint') : undefined}
            isSaving={isSaving}
            onSave={send}
            title={t('packages.form')}
            values={stored === null ? NEW_PACKAGE : valuesOf(stored)}
        >
            <TextField name="title" />
            {stored !== null && (
                <>
                    <StatusFields />
                    <TextField name="handle" />
                </>
            )}
            <TextField name="subtitle" textName="details.subtitle" />
            <LongTextField name="description" textName="package_description" />
            <ItemsField />
            <PackagePriceFields />
            <PhotosField />
            <SquarePhotoField />
            <CountedTextField longest={LONGEST_TITLE} name="search_title" />
            <CountedTextField
                longest={LONGEST_DESCRIPTION}
                name="search_description"
            />
        </FormSection>
    );
}
