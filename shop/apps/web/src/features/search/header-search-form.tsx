'use client';

import { useCallback, useRef } from 'react';

import { FieldLook } from './field-look';
import type { SearchData } from './search-data';
import { SearchField } from './search-field';

const SCROLLER = '[data-slot=navigation-menu-content]';
const EMPTY_TEXT =
    'Geen gerechten gevonden. Probeer een ander woord, zoals döner of pizza.';

type HeaderSearchFormProps = Pick<
    SearchData,
    'favourites' | 'list' | 'prices'
>;

export function HeaderSearchForm(data: HeaderSearchFormProps) {
    const scroller = useRef<HTMLElement | null>(null);
    const findScroller = useCallback((form: HTMLFormElement | null) => {
        scroller.current = form?.closest<HTMLElement>(SCROLLER) ?? null;
    }, []);

    return (
        <form
            action="/"
            className="desktop:min-h-[390px]"
            method="get"
            ref={findScroller}
            role="search"
        >
            <SearchField
                {...data}
                emptyText={EMPTY_TEXT}
                hasFocus
                label="Zoek een gerecht"
                loadsAtOnce
                look={FieldLook.Panel}
                scroller={scroller}
            />
        </form>
    );
}
