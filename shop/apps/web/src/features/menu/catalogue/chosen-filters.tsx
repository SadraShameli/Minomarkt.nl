'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { Icon, IconName } from '~/components/icons';
import { Badge } from '~/components/ui/badge';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { FILTER_BUTTON_MARK } from './filter-parts';
import { addressOfSelection, EVERYTHING, type Selection } from './selection';

const CHIP = '[data-chosen-filter]';

function shownFilterButton(): HTMLElement | undefined {
    return [
        ...document.querySelectorAll<HTMLElement>(`[${FILTER_BUTTON_MARK}]`),
    ].find(({ offsetWidth }) => offsetWidth > 0);
}

export function ChosenFilters({
    hasDishes,
}: {
    readonly hasDishes: boolean;
}) {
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

    const take = (next: Selection, place: number): void => {
        owedPlace.current = place;
        choose(next);
        showListStart(false);
    };

    if (chosen.length === 0) {
        return null;
    }

    return (
        <ul
            className="flex flex-wrap items-center gap-2 text-[16px] font-bold desktop:text-[18px]"
            ref={list}
        >
            {chosen.map(({ key, name, without }, place) => (
                <li key={key}>
                    <Badge
                        className="h-11 gap-2 bg-primary-200 pr-space-12 pl-space-18 text-[16px] font-bold transition-colors hover:bg-primary-300 focus-visible:rounded-pill desktop:text-[18px] [&>svg]:size-size-18"
                        render={
                            <Link
                                aria-label={`Verwijder filter ${name}`}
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
                        <Icon name={IconName.Close} />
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
                        <span className="link-line">Wis filters</span>
                    </Link>
                </li>
            )}
        </ul>
    );
}
