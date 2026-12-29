'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Button } from '~/components/ui/button';
import {
    OPENER_MARK,
    openWindow,
    prepareWindow,
    WindowKind,
} from '~/features/dish';
import { LABEL_ICONS } from '~/features/menu/dish-labels';
import { useCardNow } from '~/features/menu/menu-now';
import { useVisitor } from '~/features/menu/visitor';
import { extraAmountText } from '~/lib/extra-amount';
import { Link } from '~/lib/i18n/navigation';
import { inSentence } from '~/lib/in-sentence';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { type CardDish, type CardSize, CategoryLayout } from './card-data';
import { cardDishWithNow } from './card-dish-now';

const DISH_MARK = 'data-menu-dish';

interface MenuDishProps {
    readonly dish: CardDish;
    readonly layout: CategoryLayout;
}

interface PriceProps {
    readonly dish: CardDish;
    readonly isOrderable: boolean;
    readonly onPress: (opener: HTMLElement, choiceId?: Id) => void;
    readonly size: CardSize | null;
}

const PRICE =
    'grid min-h-size-44-48 min-w-[72px] content-center place-items-center rounded-corner-21-24 px-[9px] py-1 text-[16px] leading-[1.1] font-extrabold tabular-nums desktop:min-w-24 desktop:px-3 desktop:text-[19px]';
const PRICE_OF_SIZE =
    'max-desktop:flex max-desktop:min-w-max max-desktop:shrink-0 max-desktop:basis-[calc((100%-1rem)/3)] max-desktop:items-center max-desktop:justify-center max-desktop:gap-[5px] max-desktop:px-1 max-desktop:py-0 max-[374px]:gap-1 max-[374px]:text-[15px] large-text:justify-between large-text:gap-3 large-text:px-4 large-text:py-1';
const QUIET_TEXT =
    'mt-1 max-w-[58ch] text-[16px] leading-[1.35] text-(--menu-quiet) desktop:text-[17px]';

function savedOf({
    priceCents,
    wasCents,
}: Pick<CardDish, 'priceCents' | 'wasCents'>): number | null {
    return priceCents === null || wasCents === null
        ? null
        : wasCents - priceCents;
}

function Price({ dish, isOrderable, onPress, size }: PriceProps) {
    const t = useTranslations();
    const locale = useLocale();
    const priceCents = size?.priceCents ?? dish.priceCents;
    if (priceCents === null) {
        return null;
    }
    const savedCents = savedOf(dish);
    const wasCents = savedCents === null ? null : priceCents + savedCents;
    const words = (
        <>
            {size !== null && (
                <span className="text-[14px] font-semibold whitespace-nowrap">
                    {size.label}
                </span>
            )}
            {wasCents !== null && (
                <del className="text-[14px] font-semibold">
                    <span className="sr-only">{t('common.price.was')} </span>
                    {amountText(wasCents, { locale })}
                </del>
            )}
            {amountText(priceCents, { locale })}
        </>
    );
    const look = cn(
        PRICE,
        size !== null && PRICE_OF_SIZE,
        size !== null && wasCents !== null && 'max-desktop:px-3.5',
    );

    return isOrderable ? (
        <Button
            aria-haspopup="dialog"
            className={cn(
                look,
                'bg-(--menu-soft) hover:bg-(--menu-ink) hover:text-(--menu-color)',
            )}
            onClick={({ currentTarget }) => {
                onPress(currentTarget, size?.choiceId);
            }}
            onPointerDown={() => {
                void prepareWindow(WindowKind.Dish, dish.address);
            }}
            size="none"
            variant="plain"
            {...{ [OPENER_MARK]: dish.id }}
        >
            <span className="sr-only">
                {t('menu.card.orderDish', { dish: dish.name })},{' '}
            </span>
            {words}
        </Button>
    ) : (
        <p className={look}>{words}</p>
    );
}

export function MenuDish({ dish: shown, layout }: MenuDishProps) {
    const dish = cardDishWithNow(shown, useCardNow(shown.id));
    const t = useTranslations('menu.card');
    const common = useTranslations('common.dish');
    const savedCents = savedOf(dish);
    const locale = useLocale();
    const { mayOrder } = useVisitor();
    const link = useRef<HTMLAnchorElement>(null);
    const isOrderable = dish.isOrderable && mayOrder;
    const hasSizes = dish.sizes.length > 0;
    const isTwoColumns = layout === CategoryLayout.TwoColumns;

    const open = (opener: HTMLElement | null, startChoiceId?: Id): void => {
        void openWindow({
            address: dish.address,
            kind: WindowKind.Dish,
            opener,
            startChoiceId,
        });
    };

    return (
        <Enter
            className={cn(
                'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-[9px] border-t-2 border-(--menu-line) py-space-12-14 desktop:min-h-23 desktop:gap-x-5 desktop:gap-y-1 large-text:grid-cols-1',
                hasSizes && 'max-desktop:grid-cols-1',
                isTwoColumns &&
                    'desktop:items-start min-[1361px]:min-h-19 min-[1361px]:items-center',
            )}
            effect={EntranceEffect.Dish}
            render={<li />}
            {...{ [DISH_MARK]: dish.id }}
        >
            <div>
                <h3 className="flex flex-wrap items-center gap-x-space-9-10 gap-y-[3px] text-[18px] leading-[1.15] font-extrabold tracking-[-0.015em] desktop:text-[22px]">
                    <Link
                        className={cn(
                            "after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:inset-x-[-12px] focus-visible:after:inset-y-[5px] focus-visible:after:rounded-corner-14-16 focus-visible:after:outline-3 focus-visible:after:outline-(--focus-ring,var(--color-primary-700))",
                            savedCents === null && 'flex-[1_0_100%]',
                        )}
                        href={routes.dish(dish)}
                        onNavigate={(event) => {
                            if (isOrderable) {
                                event.preventDefault();
                                open(link.current);
                            }
                        }}
                        prefetch={false}
                        ref={link}
                    >
                        <span className="link-line">{unbroken(dish.name)}</span>
                    </Link>
                    {savedCents !== null && (
                        <span className="rounded-[8px] bg-primary-700 px-1.5 py-1 text-14-15 leading-none font-extrabold tracking-normal whitespace-nowrap text-white">
                            −{amountText(savedCents, { locale })}
                        </span>
                    )}
                    {dish.labels.map((label) => (
                        <span
                            className="inline-flex items-center gap-[5px] text-14-15 leading-none font-semibold tracking-normal whitespace-nowrap text-(--menu-quiet) [&_svg]:size-size-14-16"
                            key={label}
                        >
                            {LABEL_ICONS[label]}
                            {common(`labels.${label}`)}
                        </span>
                    ))}
                </h3>
                {dish.text !== '' && (
                    <p className={QUIET_TEXT}>{unbroken(dish.text)}</p>
                )}
                {dish.extras.map(({ name, priceCents }) => (
                    <p className={QUIET_TEXT} key={name}>
                        {t('withExtra', { extra: inSentence(name, locale) })}
                        {'\u00A0'}
                        <strong>{extraAmountText(priceCents, locale)}</strong>
                    </p>
                ))}
                {dish.allergens !== null && (
                    <p className={QUIET_TEXT}>
                        {common('allergens')} {dish.allergens}
                    </p>
                )}
            </div>
            {dish.isInStock ? (
                <div
                    className={cn(
                        'relative z-1 grid grid-flow-col gap-1.5 large-text:justify-start',
                        hasSizes &&
                            'max-desktop:flex max-desktop:flex-wrap max-desktop:gap-2 large-text:grid large-text:grid-flow-row large-text:grid-cols-1',
                    )}
                >
                    {(hasSizes ? dish.sizes : [null]).map((size) => (
                        <Price
                            dish={dish}
                            isOrderable={isOrderable}
                            key={size?.choiceId ?? 'price'}
                            onPress={open}
                            size={size}
                        />
                    ))}
                </div>
            ) : (
                <p className="text-15-16 leading-[1.2] font-semibold text-(--menu-quiet) max-desktop:col-span-full desktop:max-w-[12ch] desktop:text-end">
                    {t('unavailable')}
                </p>
            )}
        </Enter>
    );
}
