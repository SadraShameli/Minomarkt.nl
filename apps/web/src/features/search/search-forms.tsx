'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import { useCallback, useRef } from 'react';

import { Button } from '~/components/ui/button';
import { routes } from '~/lib/routes';
import { cn } from '~/lib/utils';

import { FieldLook } from './field-look';
import type { SearchData } from './search-data';
import { SearchField } from './search-field';

export const EMPTY_TEXT =
    'Geen resultaten gevonden. Probeer een ander woord, zoals döner of pizza.';

interface SiteSearchFormProps extends Pick<SearchData, 'list' | 'prices'> {
    readonly className?: string;
}

export function SiteSearchForm({
    className,
    list,
    prices,
}: SiteSearchFormProps) {
    const locale = useLocale();
    const form = useRef<HTMLFormElement>(null);

    return (
        <form
            action={localizedPath(routes.home, locale)}
            className={cn(
                'flex h-14 items-center gap-1.5 rounded-pill bg-white p-1.5 pl-space-16-18 text-primary-950 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-primary-700 desktop:h-17 desktop:pl-6 narrow:pl-4.5',
                className,
            )}
            method="get"
            ref={form}
            role="search"
        >
            <SearchField
                className="min-w-0 flex-1"
                emptyText={EMPTY_TEXT}
                label="Zoek een gerecht"
                list={list}
                listAnchor={form}
                look={FieldLook.Pill}
                prices={prices}
            />
            <Button
                className="h-size-44-50 flex-none px-space-16-20 text-16-17 max-[380px]:px-[13px] desktop:h-14 desktop:px-6.5 desktop:text-[18px]"
                type="submit"
                variant="dark"
            >
                Zoeken
            </Button>
        </form>
    );
}

const SCROLLER = '[data-slot=navigation-menu-content]';
const NO_DISHES =
    'Geen gerechten gevonden. Probeer een ander woord, zoals döner of pizza.';

type HeaderSearchFormProps = Pick<SearchData, 'favourites' | 'list' | 'prices'>;

export function HeaderSearchForm(data: HeaderSearchFormProps) {
    const locale = useLocale();
    const scroller = useRef<HTMLElement | null>(null);
    const findScroller = useCallback((form: HTMLFormElement | null) => {
        scroller.current = form?.closest<HTMLElement>(SCROLLER) ?? null;
    }, []);

    return (
        <form
            action={localizedPath(routes.home, locale)}
            className="desktop:min-h-[390px]"
            method="get"
            ref={findScroller}
            role="search"
        >
            <SearchField
                {...data}
                emptyText={NO_DISHES}
                hasFocus
                label="Zoek een gerecht"
                loadsAtOnce
                look={FieldLook.Panel}
                scroller={scroller}
            />
        </form>
    );
}
