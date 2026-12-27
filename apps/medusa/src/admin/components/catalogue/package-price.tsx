import { Text } from '@medusajs/ui';
import { packageSaving } from '@minomarkt/money';
import { amountText } from '@minomarkt/shared/amounts';
import { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { useEffect, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ChoiceField, NumberField } from '~/admin/components/fields';
import { NotRead } from '~/admin/components/not-read';

import { PackageItems, useDishesPrice } from './package-client';

const WAIT_MS = 600;

const AMOUNTS = {
    [PriceRule.Sum]: null,
    [PriceRule.Percent]: 'percentHundredths',
    [PriceRule.FixedDiscount]: 'discountCents',
    [PriceRule.FixedPrice]: 'priceCents',
} as const satisfies Readonly<Record<PriceRule, string | null>>;

export interface PriceValues {
    readonly discountCents: number | null;
    readonly percentHundredths: number | null;
    readonly priceCents: number | null;
    readonly rule: PriceRule;
}

interface PricedValues {
    readonly items: PackageItems;
    readonly price: PriceValues;
}

function useSettled(value: string): string {
    const [settled, setSettled] = useState(value);
    useEffect(() => {
        const wait = setTimeout(() => setSettled(value), WAIT_MS);
        return () => clearTimeout(wait);
    }, [value]);
    return settled;
}

interface AmountsProps {
    readonly dishesCents: number;
    readonly price: PackagePrice;
}

function Amounts({ dishesCents, price }: AmountsProps) {
    const { t } = useTranslation('catalogue');
    const savingCents = packageSaving(dishesCents, price);
    const amounts = {
        dishes: dishesCents,
        saving: savingCents,
        total: dishesCents - savingCents,
    };
    return (
        <dl className="flex flex-col gap-y-1">
            {Object.entries(amounts).map(([name, cents]) => (
                <div className="flex justify-between gap-x-4" key={name}>
                    <Text asChild size="small">
                        <dt>{t(`packages.price.${name}`)}</dt>
                    </Text>
                    <Text asChild size="small" weight="plus">
                        <dd>{amountText(cents)}</dd>
                    </Text>
                </div>
            ))}
        </dl>
    );
}

function PriceNow({ items, price }: PricedValues) {
    const { t } = useTranslation('catalogue');
    const chosen = JSON.stringify(items);
    const settled = useSettled(chosen);
    const dishes = useDishesPrice(PackageItems.parse(JSON.parse(settled)));
    const { data, isError } = dishes;

    if (items.length === 0) {
        return <Text size="small">{t('packages.price.noDishes')}</Text>;
    }
    const rule = PackagePrice.safeParse(price).data;
    if (rule === undefined) {
        return <Text size="small">{t('packages.price.noAmount')}</Text>;
    }
    if (settled !== chosen || (data === undefined && !isError)) {
        return (
            <Text aria-live="off" size="small">
                {t('packages.price.wait')}
            </Text>
        );
    }
    if (data === undefined) {
        return <NotRead failed={t('packages.price.failed')} query={dishes} />;
    }
    return data === null ? (
        <Text size="small">{t('packages.price.noPrice')}</Text>
    ) : (
        <Amounts dishesCents={data} price={rule} />
    );
}

export function PackagePriceFields() {
    const { t } = useTranslation('catalogue');
    const [items, price] = useWatch<PricedValues, ['items', 'price']>({
        name: ['items', 'price'],
    });
    const amount = AMOUNTS[price.rule];
    return (
        <>
            <ChoiceField
                choices={Object.values(PriceRule).map((rule) => ({
                    label: t(`packages.rules.${rule}`),
                    value: rule,
                }))}
                name="price.rule"
            />
            {amount !== null && (
                <NumberField isPrice key={amount} name={`price.${amount}`} />
            )}
            <div
                aria-live="polite"
                className="bg-ui-bg-subtle rounded-lg px-4 py-3"
            >
                <PriceNow items={items} price={price} />
            </div>
        </>
    );
}
