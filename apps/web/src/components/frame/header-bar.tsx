'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { ShoppingCart, User } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';

import { showMissingPart } from '~/components/messages';
import { loadHeaderSearch } from '~/features/search/late-header-search';
import { SEARCH_OPENER_MARK } from '~/features/search/opener-mark';
import { HEADER } from '~/lib/follow-page';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { onDemand, useLatePart } from '~/lib/on-demand';
import { routes } from '~/lib/routes';
import { useBackCloses } from '~/lib/use-back-closes';
import { useMatches } from '~/lib/use-mobile';
import { cn } from '~/lib/utils';

import type { ChangePanel } from './header-menus';
import { leaveToBrowser, ROUND_BUTTON, SEARCH_PANEL } from './header-parts';
import { LanguagePicker } from './language-picker';
import type { NavigationItem } from './navigation';
import { PhoneMenu } from './phone-menu';
import { StillMainMenu, StillSearchButton } from './still-menus';

export interface HeaderBarProps {
    readonly account: ReactNode;
    readonly cartCount: ReactNode;
    readonly contactUrl: string;
    readonly items: readonly NavigationItem[];
    readonly logo: ReactNode;
    readonly search: ReactNode;
    readonly shopName: string;
}

const menus = onDemand(async () => {
    const [loaded] = await Promise.all([
        import('./header-menus'),
        loadHeaderSearch(),
    ]);
    return loaded;
});

const HOVER = 'trigger-hover';
const PRESS_BESIDE = 'outside-press';
const SEARCH_FIELD = '[data-slot="navigation-menu-popup"] input';
const OPENED = '[aria-expanded="true"]';
const SEARCH_OPENER = `[${SEARCH_OPENER_MARK}]`;
const WIDE = '(width >= 1081px)';
const AROUND_PANEL = `${HEADER}, [data-slot="navigation-menu-popup"]`;

const BAR =
    'fixed top-2.5 z-46 text-primary-950 desktop:top-4 print:hidden end-3 start-3 desktop:end-[max(16px,calc((100vw-1400px)/2))] desktop:start-[max(16px,calc((100vw-1400px)/2))]';

function isSearching(): boolean {
    const field = document.querySelector<HTMLInputElement>(SEARCH_FIELD);

    return field !== null && field.value !== '';
}

export function HeaderBar({
    account,
    cartCount,
    contactUrl,
    items,
    logo,
    search,
    shopName,
}: HeaderBarProps) {
    const t = useTranslations('frame');
    const locale = useLocale();
    const [bar, setBar] = useState<HTMLElement | null>(null);
    const [menuPlace, setMenuPlace] = useState<HTMLElement | null>(null);
    const [searchPlace, setSearchPlace] = useState<HTMLElement | null>(null);
    const [panel, setPanel] = useState<string | null>(null);
    const [isMenuOpen, setMenuOpen] = useState(false);
    const [wasOpened, setWasOpened] = useState(false);
    const [isHeld, setHeld] = useState(false);
    const isWide = useMatches(WIDE);
    const pathname = usePathname();
    const [shownPage, setShownPage] = useState(pathname);
    if (shownPage !== pathname) {
        setShownPage(pathname);
        setPanel(null);
        setMenuOpen(false);
    }
    if (panel !== null && !wasOpened) {
        setWasOpened(true);
    }
    const isOpen = panel !== null || isMenuOpen;
    useBackCloses(!isWide && panel !== null, () => setPanel(null));
    const focusOpener = (): void => {
        bar?.querySelector<HTMLElement>(OPENED)?.focus({ preventScroll: true });
    };
    const reach = (): void => {
        menus.load().catch(() => undefined);
        setHeld(true);
        const letGo = () => window.setTimeout(() => setHeld(false), 0);
        window.addEventListener('pointerup', letGo, { once: true });
        window.addEventListener('pointercancel', letGo, { once: true });
    };
    useLatePart(menus, isWide);
    const loaded = useLatePart(menus, panel !== null, () => {
        if (panel === SEARCH_PANEL && navigator.onLine) {
            window.location.assign(localizedPath(routes.search, locale));
            return;
        }
        focusOpener();
        setPanel(null);
        showMissingPart();
    });
    const isReplaced = loaded !== null && (isWide || wasOpened) && !isHeld;

    useEffect(() => {
        const wide = window.matchMedia(WIDE);
        const close = () => {
            setPanel(null);
            setMenuOpen(false);
        };
        wide.addEventListener('change', close);
        window.addEventListener('pageshow', close);
        return () => {
            wide.removeEventListener('change', close);
            window.removeEventListener('pageshow', close);
        };
    }, []);

    useEffect(() => {
        const openSearch = (event: globalThis.MouseEvent): void => {
            if (
                event.target instanceof Element &&
                event.target.closest(SEARCH_OPENER) &&
                !leaveToBrowser(event)
            ) {
                event.preventDefault();
                setPanel(SEARCH_PANEL);
            }
        };
        document.addEventListener('click', openSearch);
        return () => document.removeEventListener('click', openSearch);
    }, []);

    useEffect(() => {
        if (panel === null) {
            return undefined;
        }
        const leave = ({ target }: FocusEvent): void => {
            if (
                target instanceof Element &&
                target.closest(AROUND_PANEL) === null
            ) {
                setPanel(null);
            }
        };
        document.addEventListener('focusin', leave);
        return () => document.removeEventListener('focusin', leave);
    }, [panel]);

    const change: ChangePanel = (value, details) => {
        if (
            details.reason === HOVER &&
            panel === SEARCH_PANEL &&
            isSearching()
        ) {
            details.cancel();
            return;
        }
        if (details.reason === PRESS_BESIDE) {
            focusOpener();
        }
        setPanel(typeof value === 'string' ? value : null);
    };

    return (
        <>
            <div
                aria-hidden
                className={cn(
                    'fixed inset-0 z-45 holds-scroll bg-primary-900/72 transition-[opacity,visibility] duration-300 print:hidden',
                    !isOpen && 'invisible opacity-0',
                )}
                data-slot="header-dim"
                onMouseDown={(event) => event.preventDefault()}
            />
            <header className={BAR}>
                <div className="relative flex items-center">
                    <div
                        className={cn(
                            'flex min-h-14 w-full items-center rounded-pill bg-white ps-4 pe-1.5 shadow-below desktop:min-h-19 desktop:gap-1.5 desktop:ps-[26px] desktop:pe-3 desktop:shadow-float large-text:flex-wrap large-text:justify-end large-text:rounded-[28px] large-text:p-1.5',
                            isMenuOpen && '[anchor-name:--header-bar]',
                            isOpen && 'overflow-hidden overscroll-contain',
                        )}
                        ref={setBar}
                    >
                        <div className="me-auto flex min-w-0 pe-1.5 navigation:me-0 navigation:flex-1 navigation:pe-0">
                            <Link
                                aria-label={t('home', { shop: shopName })}
                                className="tap-target min-w-0 navigation:flex-none large-text:ps-2"
                                href={routes.home}
                            >
                                {logo}
                            </Link>
                        </div>
                        <nav
                            aria-label={t('navigation')}
                            className="me-3.5 hidden navigation:block"
                            ref={setMenuPlace}
                        >
                            {!isReplaced && (
                                <StillMainMenu
                                    items={items}
                                    onReach={reach}
                                    onShow={setPanel}
                                    panel={panel}
                                />
                            )}
                        </nav>
                        <div className="flex flex-none items-center justify-end gap-0.5 navigation:flex-1 large-text:contents">
                            <LanguagePicker />
                            <div className="contents" ref={setSearchPlace}>
                                {!isReplaced && (
                                    <StillSearchButton
                                        onReach={reach}
                                        onShow={setPanel}
                                        panel={panel}
                                    />
                                )}
                            </div>
                            <Link
                                className={ROUND_BUTTON}
                                href={routes.cart}
                                prefetch={false}
                            >
                                <ShoppingCart />
                                <span className="sr-only">{t('cart')}</span>
                                {cartCount}
                            </Link>
                            <Link
                                className={cn(
                                    ROUND_BUTTON,
                                    'hidden navigation:grid',
                                )}
                                href={routes.account.index}
                            >
                                <User />
                                <span className="sr-only">{account}</span>
                            </Link>
                            <PhoneMenu
                                account={account}
                                contactUrl={contactUrl}
                                isOpen={isMenuOpen}
                                items={items}
                                onOpenChange={setMenuOpen}
                            />
                        </div>
                        {isReplaced && bar && menuPlace && searchPlace && (
                            <loaded.HeaderMenus
                                bar={bar}
                                items={items}
                                menuPlace={menuPlace}
                                onChange={change}
                                panel={panel}
                                search={search}
                                searchPlace={searchPlace}
                            />
                        )}
                    </div>
                </div>
            </header>
        </>
    );
}
