'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale } from 'next-intl';
import { useCallback, useRef } from 'react';

import { routes } from '~/lib/routes';

import { FieldLook } from './field-look';
import type { SearchData } from './search-data';
import { SearchField } from './search-field';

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
