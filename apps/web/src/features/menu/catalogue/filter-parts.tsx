'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { Settings2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { PlainLink } from '~/components/page/plain-link';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { useCatalogueWish } from './catalogue-wish';
import type { CatalogueFilter, FilterParameter } from './filter-dishes';
import {
    addressOfSelection,
    CatalogueParameter,
    EVERYTHING,
    LABEL_PLACES,
    type Selection,
} from './selection';

export const FILTER_BUTTON_MARK = 'data-filter-button';

export const TILE =
    'group/option relative mb-0 flex min-h-size-44-48 cursor-pointer items-center gap-2 rounded-corner-21-24 bg-primary-100 py-1.5 pe-space-16-18 ps-space-11-12 text-16-18 leading-[1.2] font-bold transition-colors hover:bg-primary-300 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-primary-700 has-checked:bg-primary-950 has-checked:text-white has-data-checked:bg-primary-950 has-data-checked:text-white has-data-checked:hover:bg-primary-950';
export const TILES = 'flex flex-wrap gap-2 desktop:gap-space-9-10';

interface FilterButtonProps {
    readonly className?: string;
    readonly countClassName?: string;
}

interface PlainFiltersProps {
    readonly filters: readonly CatalogueFilter[];
}

function labelAt(address: string): DishLabel | undefined {
    return Object.values(DishLabel).find(
        (label) => LABEL_PLACES[label].address === address,
    );
}

export function chosenIn(
    selection: Selection,
    parameter: FilterParameter,
): string[] {
    switch (parameter) {
        case CatalogueParameter.Categories: {
            return [...selection.categories];
        }
        case CatalogueParameter.Ingredients: {
            return [...selection.ingredients];
        }
        case CatalogueParameter.Labels: {
            return selection.labels.map((label) => LABEL_PLACES[label].address);
        }
    }
}

export function pressOption(
    selection: Selection,
    parameter: FilterParameter,
    address: string,
): Selection {
    const before = chosenIn(selection, parameter);
    const after = before.includes(address)
        ? before.filter((one) => one !== address)
        : [...before, address];
    switch (parameter) {
        case CatalogueParameter.Categories: {
            return { ...selection, categories: after };
        }
        case CatalogueParameter.Ingredients: {
            return { ...selection, ingredients: after };
        }
        case CatalogueParameter.Labels: {
            return {
                ...selection,
                labels: after.flatMap((one) => labelAt(one) ?? []),
            };
        }
    }
}

export function FilterButton({ className, countClassName }: FilterButtonProps) {
    const t = useTranslations('menu.catalogue');
    const { chosen, isFilterOpen, setFilterOpen } = useCatalogueWish();

    return (
        <Button
            aria-expanded={isFilterOpen}
            aria-haspopup="dialog"
            className={cn('text-16-17', className)}
            onClick={() => setFilterOpen(true)}
            size="none"
            variant="soft"
            {...{ [FILTER_BUTTON_MARK]: '' }}
        >
            <Settings2 className="size-size-20-22" />
            {t('filters')}
            {chosen.length > 0 && (
                <span
                    className={cn(
                        'h-size-22-24 min-w-size-22-24 rounded-pill bg-primary-700 px-[7px] text-center text-14-15 leading-(--spacing-size-22-24) text-white',
                        countClassName,
                    )}
                >
                    {chosen.length}
                    <span className="sr-only"> {t('chosen')}</span>
                </span>
            )}
        </Button>
    );
}

export function PlainFilters({ filters }: PlainFiltersProps) {
    const t = useTranslations('menu.catalogue');
    const common = useTranslations('common');
    const locale = useLocale();
    const { book, shown } = useCatalogueWish();
    const start = new URL(
        addressOfSelection(
            {
                ...EVERYTHING,
                allergens: shown.allergens,
                place: shown.place,
                word: shown.word,
            },
            book,
        ),
        'https://shop.example.test',
    );

    return (
        <noscript>
            <form
                action={localizedPath(start.pathname, locale)}
                className="grid gap-[23px] py-space-37-45"
                method="get"
            >
                {[...start.searchParams].map(([name, value]) => (
                    <input key={name} name={name} type="hidden" value={value} />
                ))}
                {filters.map(({ label, options, parameter }) => (
                    <fieldset key={parameter}>
                        <legend className="mb-[11px] text-[21px] font-bold">
                            {label}
                        </legend>
                        <div className={TILES}>
                            {options.map(({ address, name }) => (
                                <label className={TILE} key={address}>
                                    <input
                                        defaultChecked={chosenIn(
                                            shown,
                                            parameter,
                                        ).includes(address)}
                                        name={`${parameter}[]`}
                                        type="checkbox"
                                        value={address}
                                    />
                                    {name}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                ))}
                <div className="flex flex-wrap items-center gap-space-11-12">
                    <Button type="submit" variant="dark">
                        {t('showResults')}
                    </Button>
                    <PlainLink className="font-bold" href={book.orderPage}>
                        <span className="link-line-always">
                            {common('clearFilters')}
                        </span>
                    </PlainLink>
                </div>
            </form>
        </noscript>
    );
}
