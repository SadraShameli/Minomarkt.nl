'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { MotionStyle } from '~/components/motion/timing';
import { LinkedWords } from '~/components/page/linked-words';
import { Button } from '~/components/ui/button';
import { extraAmountText } from '~/lib/extra-amount';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { type CardCategory, type CardFact, CategoryLayout } from './card-data';
import { MenuDish } from './menu-dish';

export const CATEGORY_MARK = 'data-menu-category';
export const WHOLE_MARK = 'data-menu-whole';

const DRAWN_WHEN_NEAR =
    '[contain-intrinsic-height:auto_calc(var(--dishes)*108px)] [content-visibility:auto] [overflow-clip-margin:12px] in-data-menu-whole:[content-visibility:visible] print:[content-visibility:visible]';

const FOLDED = '[@media(scripting:enabled)]:hidden';
const FOLDED_ON_PHONE = '[@media(scripting:enabled)]:max-desktop:hidden';

function Fact({
    fact,
    isOpen,
}: {
    readonly fact: CardFact;
    readonly isOpen: boolean;
}) {
    const locale = useLocale();
    const last = fact.options.length - 1;

    return (
        <div className={cn(!fact.isPaid && !isOpen && FOLDED_ON_PHONE)}>
            <dt className="font-bold">{fact.title}</dt>
            <dd>
                {fact.options.map(({ name, priceCents }, index) => (
                    <span key={name}>
                        <span className="whitespace-nowrap">
                            {name}
                            {priceCents > 0 && (
                                <>
                                    {'\u00A0'}
                                    <strong>
                                        {extraAmountText(priceCents, locale)}
                                    </strong>
                                </>
                            )}
                            {index < last && ' ·'}
                        </span>{' '}
                    </span>
                ))}
            </dd>
        </div>
    );
}

export function MenuCategory({
    category,
    isFiltered,
}: {
    readonly category: CardCategory;
    readonly isFiltered: boolean;
}) {
    const { address, anchor, details, dishes, facts, layout, name, summary } =
        category;
    const t = useTranslations('menu.card');
    const [isOpen, setIsOpen] = useState(false);
    const titleId = `${anchor}-title`;
    const detailsId = useId();
    const roomOfDishes: MotionStyle = { '--dishes': String(dishes.length) };

    return (
        <section
            aria-labelledby={titleId}
            className={cn(
                'scroll-mt-(--menu-landing) [--menu-line:var(--menu-rule,--alpha(var(--menu-ink)_/_20%))] [--menu-soft:var(--menu-tint,--alpha(var(--menu-ink)_/_9%))] desktop:grid desktop:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] desktop:gap-x-18 desktop:max-[1360px]:grid-cols-1 desktop:max-[1360px]:gap-space-23-28',
                !isFiltered && '[&+&]:mt-[43px] desktop:[&+&]:mt-22',
            )}
            id={anchor}
            {...{ [CATEGORY_MARK]: '' }}
        >
            <div className="mb-4 desktop:sticky desktop:top-(--menu-landing) desktop:mb-0 desktop:self-start desktop:max-[1360px]:static min-[1361px]:[container-type:inline-size]">
                <Enter
                    className={cn(
                        'text-[length:min(39px,calc((84vw-34px)/7))] leading-[0.92] font-extrabold tracking-[-0.03em] text-balance outline-none desktop:text-[length:clamp(40px,4.3vw,62px)] min-[1361px]:text-[length:min(4.3vw,14.6cqi,62px)]',
                        isFiltered && 'max-desktop:text-[29px]',
                    )}
                    effect={EntranceEffect.Title}
                    id={titleId}
                    render={<h2 />}
                    tabIndex={-1}
                >
                    <Link
                        className="tap-target"
                        href={routes.category(address)}
                    >
                        <span className="link-line link-line-strong">
                            {unbroken(name)}
                        </span>
                    </Link>
                </Enter>
                {!isFiltered && summary !== '' && (
                    <Enter
                        className="mt-[9px] text-[16px] leading-[1.4] text-(--menu-quiet) desktop:mt-[18px] desktop:text-[18px] desktop:leading-[1.45]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        <LinkedWords>{summary}</LinkedWords>{' '}
                        {details !== '' && (
                            <>
                                <span
                                    className={cn(!isOpen && FOLDED)}
                                    id={detailsId}
                                >
                                    <LinkedWords>{details}</LinkedWords>{' '}
                                </span>
                                <Button
                                    aria-controls={detailsId}
                                    aria-expanded={isOpen}
                                    className="relative inline-block text-(--menu-ink) after:absolute after:inset-x-[-8px] after:inset-y-[-12px] after:content-[''] [@media(scripting:none)]:hidden"
                                    onClick={() => setIsOpen(!isOpen)}
                                    size="none"
                                    variant="plain"
                                >
                                    <span className="link-line-always">
                                        {t(isOpen ? 'less' : 'more')}
                                    </span>
                                    <span className="sr-only">
                                        {' '}
                                        {t('about', { category: name })}
                                    </span>
                                </Button>
                            </>
                        )}
                    </Enter>
                )}
                {!isFiltered && facts.length > 0 && (
                    <Enter
                        className={cn(
                            'mt-space-11-12 grid w-fit gap-2 rounded-corner-17-20 bg-(--menu-soft) px-space-14-16 pt-space-11-13 pb-space-12-14 text-15-16 leading-[1.35] desktop:mt-[18px]',
                            !isOpen &&
                                !facts.some(({ isPaid }) => isPaid) &&
                                details !== '' &&
                                FOLDED_ON_PHONE,
                        )}
                        effect={EntranceEffect.Rise}
                        render={<dl />}
                    >
                        {facts.map((fact) => (
                            <Fact
                                fact={fact}
                                isOpen={isOpen || details === ''}
                                key={fact.title}
                            />
                        ))}
                    </Enter>
                )}
            </div>
            <ul
                className={cn(
                    DRAWN_WHEN_NEAR,
                    layout === CategoryLayout.TwoColumns &&
                        'desktop:grid desktop:grid-cols-2 desktop:items-stretch desktop:gap-x-12 min-[1361px]:block',
                )}
                style={roomOfDishes}
            >
                {dishes.map((dish) => (
                    <MenuDish dish={dish} key={dish.id} layout={layout} />
                ))}
            </ul>
        </section>
    );
}
