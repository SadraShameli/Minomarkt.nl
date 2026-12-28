'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Badge } from '~/components/ui/badge';
import { Link } from '~/lib/i18n/navigation';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { FILTER_BUTTON_MARK } from './filter-parts';
import { addressOfSelection, EVERYTHING, type Selection } from './selection';

const CHIP = '[data-chosen-filter]';
const FILTER_BUTTON = `[${FILTER_BUTTON_MARK}]`;

function shownFilterButton(): HTMLElement | undefined {
    return [...document.querySelectorAll<HTMLElement>(FILTER_BUTTON)].find(
        ({ offsetWidth }) => offsetWidth > 0,
    );
}

export function ChosenFilters({ hasDishes }: { readonly hasDishes: boolean }) {
    const t = useTranslations('menu.catalogue');
    const common = useTranslations('common');
    const { book, choose, chosen } = useCatalogueWish();
    const list = useRef<HTMLUListElement>(null);
    const owedPlace = useRef<number | null>(null);

    useEffect(() => {
        const place = owedPlace.current;
        if (place === null) {
            return;
        }
        owedPlace.current = null;
        const left = [
            ...(list.current?.querySelectorAll<HTMLElement>(CHIP) ?? []),
        ];
        (left[place] ?? left.at(-1) ?? shownFilterButton())?.focus({
            preventScroll: true,
        });
    }, [chosen.length]);

    if (chosen.length === 0) {
        return null;
    }

    const take = (next: Selection, place: number): void => {
        owedPlace.current = place;
        choose(next);
        showListStart(false);
    };

    return (
        <ul
            className="flex flex-wrap items-center gap-2 text-[16px] font-bold desktop:text-[18px]"
            ref={list}
        >
            {chosen.map(({ key, name, without }, place) => (
                <li key={key}>
                    <Badge
                        className="h-11 gap-2 bg-primary-200 ps-space-16-18 pe-space-11-12 text-[16px] font-bold transition-colors hover:bg-primary-300 focus-visible:rounded-pill desktop:text-[18px] [&>svg]:size-size-16-18"
                        render={
                            <Link
                                aria-label={t('removeFilter', { filter: name })}
                                data-chosen-filter=""
                                href={addressOfSelection(without, book)}
                                onNavigate={(event) => {
                                    event.preventDefault();
                                    take(without, place);
                                }}
                                prefetch={false}
                                scroll={false}
                            />
                        }
                    >
                        {name}
                        <X />
                    </Badge>
                </li>
            ))}
            {hasDishes && (
                <li>
                    <Link
                        className="flex min-h-touch items-center px-2"
                        href={book.orderPage}
                        onNavigate={(event) => {
                            event.preventDefault();
                            take(EVERYTHING, 0);
                        }}
                        prefetch={false}
                        scroll={false}
                    >
                        <span className="link-line">
                            {common('clearFilters')}
                        </span>
                    </Link>
                </li>
            )}
        </ul>
    );
}
