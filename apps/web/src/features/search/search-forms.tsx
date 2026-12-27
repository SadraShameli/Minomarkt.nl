'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useRef } from 'react';

import { routes } from '~/lib/routes';

import { FieldLook } from './field-look';
import type { SearchData } from './search-data';
import { SearchField } from './search-field';

const SCROLLER = '[data-slot=navigation-menu-content]';

type HeaderSearchFormProps = Pick<SearchData, 'favourites' | 'list' | 'prices'>;

export function HeaderSearchForm(data: HeaderSearchFormProps) {
    const locale = useLocale();
    const t = useTranslations('search');
    const scroller = useRef<HTMLElement | null>(null);
    const findScroller = useCallback((form: HTMLFormElement | null) => {
        scroller.current = form?.closest<HTMLElement>(SCROLLER) ?? null;
    }, []);

    return (
        <form
            action={localizedPath(routes.search, locale)}
            className="desktop:min-h-[390px]"
            method="get"
            ref={findScroller}
            role="search"
        >
            <SearchField
                {...data}
                emptyText={t('noDishes')}
                hasFocus
                label={t('findDish')}
                loadsAtOnce
                look={FieldLook.Panel}
                scroller={scroller}
            />
        </form>
    );
}
