'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useRef } from 'react';

import { usePathname, useRouter } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';

import { FieldLook } from './field-look';
import { typedAddress } from './page/typed-address';
import type { SearchData } from './search-data';
import { SearchField } from './search-field';

const SCROLLER = '[data-slot=navigation-menu-content]';

export type HeaderSearchFormProps = Pick<
    SearchData,
    'favourites' | 'list' | 'prices'
>;

export function HeaderSearchForm(data: HeaderSearchFormProps) {
    const locale = useLocale();
    const t = useTranslations('search');
    const router = useRouter();
    const isOnSearchPage = usePathname() === routes.search;
    const scroller = useRef<HTMLElement | null>(null);
    const findScroller = useCallback((form: HTMLFormElement | null) => {
        scroller.current = form?.closest<HTMLElement>(SCROLLER) ?? null;
    }, []);

    return (
        <form
            action={localizedPath(routes.search, locale)}
            className="desktop:min-h-[390px]"
            method="get"
            onSubmit={(event) => {
                if (!isOnSearchPage) {
                    event.preventDefault();
                    router.push(typedAddress(event.currentTarget));
                }
            }}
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
