import { localizedPath } from '@minomarkt/shared/locale-path';
import { ChevronDownIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ComponentProps, KeyboardEvent, MouseEvent } from 'react';

import { linkTarget } from '~/components/page/arrow-link';
import { navigationMenuTriggerLook } from '~/components/ui/navigation-menu-look';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { useInBrowser } from '~/lib/use-in-browser';

import {
    EARLY_FIELD_MARK,
    leaveToBrowser,
    LinkItem,
    SEARCH_LOOK,
    SEARCH_PANEL,
    SearchIcons,
} from './header-parts';
import type { NavigationItem } from './navigation';

const OPENING_KEYS: ReadonlySet<string> = new Set([' ', 'ArrowDown']);

interface StillMenuProps {
    readonly onReach: () => void;
    readonly onShow: (panel: string | null) => void;
    readonly panel: string | null;
}

function focusField(field: HTMLInputElement | null): void {
    field?.focus();
}

function StillTrigger({
    children,
    href,
    id,
    onReach,
    onShow,
    panel,
    ...link
}: Omit<ComponentProps<'a'>, 'id'> & StillMenuProps & { readonly id: string }) {
    const hasScripts = useInBrowser();
    const isOpen = panel === id;
    const press = (event: MouseEvent): void => {
        if (!leaveToBrowser(event)) {
            event.preventDefault();
            onShow(isOpen ? null : id);
        }
    };
    const openWithKey = (event: KeyboardEvent): void => {
        if (OPENING_KEYS.has(event.key)) {
            event.preventDefault();
            onShow(id);
        }
    };

    return (
        <a
            {...link}
            {...(hasScripts && { 'aria-expanded': isOpen, role: 'button' })}
            data-press-waits=""
            href={href}
            onClick={press}
            onKeyDown={openWithKey}
            onPointerDown={onReach}
        >
            {children}
        </a>
    );
}

export function StillMainMenu({
    items,
    ...menu
}: StillMenuProps & { readonly items: readonly NavigationItem[] }) {
    const locale = useLocale();

    return (
        <ul className="flex items-center gap-1">
            {items.map((item) =>
                item.links.length === 0 ? (
                    <LinkItem item={item} key={item.id} />
                ) : (
                    <li key={item.id}>
                        <StillTrigger
                            {...menu}
                            {...linkTarget({
                                ...item,
                                url: localizedPath(item.url, locale),
                            })}
                            className={navigationMenuTriggerLook}
                            id={item.id}
                        >
                            {unbroken(item.title)}
                            <ChevronDownIcon />
                        </StillTrigger>
                        <nav aria-label={item.title} hidden>
                            {item.links.map((link) => (
                                <Link
                                    key={`${link.url} ${link.title}`}
                                    {...linkTarget(link)}
                                >
                                    {unbroken(link.title)}
                                </Link>
                            ))}
                        </nav>
                    </li>
                ),
            )}
        </ul>
    );
}

export function StillSearchButton(menu: StillMenuProps) {
    const t = useTranslations('frame');
    const locale = useLocale();

    return (
        <>
            <StillTrigger
                {...menu}
                aria-label={t('search')}
                className={SEARCH_LOOK}
                href={localizedPath(routes.search, locale)}
                id={SEARCH_PANEL}
            >
                <SearchIcons />
            </StillTrigger>
            {menu.panel === SEARCH_PANEL && (
                <input
                    aria-label={t('search')}
                    className="sr-only text-[16px]"
                    ref={focusField}
                    type="search"
                    {...{ [EARLY_FIELD_MARK]: '' }}
                />
            )}
        </>
    );
}
