'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { Search, ShoppingCart, User, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type MouseEvent,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from 'react';

import { linkTarget } from '~/components/page/arrow-link';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
} from '~/components/ui/navigation-menu';
import { SEARCH_OPENER_MARK } from '~/features/search/opener-mark';
import { HEADER } from '~/lib/follow-page';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { useBackCloses } from '~/lib/use-back-closes';
import { useInBrowser } from '~/lib/use-in-browser';
import { cn } from '~/lib/utils';

import { HeaderPanel, PANEL_BOX } from './header-panel';
import { HOVER_CLOSES_MS, HOVER_OPENS_MS } from './hover-times';
import { LanguagePicker } from './language-picker';
import type { NavigationItem } from './navigation';
import { PhoneMenu } from './phone-menu';

export interface HeaderBarProps {
    readonly account: ReactNode;
    readonly cartCount: ReactNode;
    readonly contactUrl: string;
    readonly items: readonly NavigationItem[];
    readonly logo: ReactNode;
    readonly search: ReactNode;
    readonly shopName: string;
}

type ChangeValue = NonNullable<
    ComponentProps<typeof NavigationMenu>['onValueChange']
>;

const SEARCH_PANEL = 'search';
const HOVER = 'trigger-hover';
const PRESS_BESIDE = 'outside-press';
const SEARCH_FIELD = '[data-slot="navigation-menu-popup"] input';
const OPENED = '[aria-expanded="true"]';
const SEARCH_OPENER = `[${SEARCH_OPENER_MARK}]`;
const WIDE = '(width >= 1081px)';
const HIGH_BAR = 60;
const AROUND_PANEL = `${HEADER}, [data-slot="navigation-menu-popup"]`;
const PLAIN_LINK = { 'aria-expanded': undefined, role: undefined } as const;

const BAR =
    'fixed top-2.5 z-46 text-primary-950 desktop:top-4 print:hidden end-3 start-3 desktop:end-[max(16px,calc((100vw-1400px)/2))] desktop:start-[max(16px,calc((100vw-1400px)/2))]';

const ROUND_BUTTON =
    'relative grid size-touch flex-none place-items-center rounded-full transition-colors hover:bg-primary-100 focus-visible:rounded-full aria-expanded:bg-primary-950 aria-expanded:text-white desktop:size-13 [&_svg]:size-size-22-24';

function isSearching(): boolean {
    const field = document.querySelector<HTMLInputElement>(SEARCH_FIELD);

    return field !== null && field.value !== '';
}

function leaveToBrowser({
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
}: Pick<MouseEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): boolean {
    return altKey || ctrlKey || metaKey || shiftKey;
}

function OpeningLink({ children, ...props }: ComponentProps<'a'>) {
    const hasScripts = useInBrowser();
    return (
        <a data-press-waits="" {...props} {...(hasScripts ? {} : PLAIN_LINK)}>
            {children}
        </a>
    );
}

function openHere(
    event: Parameters<
        NonNullable<ComponentProps<typeof NavigationMenuTrigger>['onClick']>
    >[0],
): void {
    if (leaveToBrowser(event)) {
        event.preventBaseUIHandler();
    } else {
        event.preventDefault();
    }
}

function MainItem({
    isOpen,
    item,
}: {
    readonly isOpen: boolean;
    readonly item: NavigationItem;
}) {
    const locale = useLocale();
    const title = unbroken(item.title);
    if (item.links.length === 0) {
        return (
            <li>
                <Link
                    className={navigationMenuTriggerStyle()}
                    {...linkTarget(item)}
                >
                    {title}
                </Link>
            </li>
        );
    }

    return (
        <NavigationMenuItem value={item.id}>
            <NavigationMenuTrigger
                nativeButton={false}
                onClick={openHere}
                render={
                    <OpeningLink
                        {...linkTarget({
                            ...item,
                            url: localizedPath(item.url, locale),
                        })}
                    />
                }
            >
                {title}
            </NavigationMenuTrigger>
            <HeaderPanel isOpen={isOpen} item={item} />
        </NavigationMenuItem>
    );
}

function SearchPlace({ children }: { readonly children: ReactNode }) {
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const field = place.current?.querySelector('input');
        field?.focus({ preventScroll: true });
        field?.select();
    }, []);

    return <div ref={place}>{children}</div>;
}

function SearchButton({ search }: { readonly search: ReactNode }) {
    const t = useTranslations('frame');
    const locale = useLocale();

    return (
        <NavigationMenuList render={<div />}>
            <NavigationMenuItem render={<div />} value={SEARCH_PANEL}>
                <NavigationMenuTrigger
                    aria-label={t('search')}
                    className={cn(ROUND_BUTTON, 'group/search')}
                    hasArrow={false}
                    nativeButton={false}
                    onClick={openHere}
                    render={
                        <OpeningLink
                            href={localizedPath(routes.search, locale)}
                        />
                    }
                >
                    <span className="group-aria-expanded/search:hidden">
                        <Search />
                    </span>
                    <span className="hidden group-aria-expanded/search:block">
                        <X />
                    </span>
                </NavigationMenuTrigger>
                <NavigationMenuContent
                    className={cn(PANEL_BOX, 'w-(--anchor-width)')}
                >
                    <SearchPlace>{search}</SearchPlace>
                </NavigationMenuContent>
            </NavigationMenuItem>
        </NavigationMenuList>
    );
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
    const bar = useRef<HTMLDivElement>(null);
    const [panel, setPanel] = useState<string | null>(null);
    const [isMenuOpen, setMenuOpen] = useState(false);
    const [isOnPhone, setOnPhone] = useState(false);
    const pathname = usePathname();
    const [shownPage, setShownPage] = useState(pathname);
    if (shownPage !== pathname) {
        setShownPage(pathname);
        setPanel(null);
        setMenuOpen(false);
    }
    const isOpen = panel !== null || isMenuOpen;
    useBackCloses(isOnPhone && panel !== null, () => setPanel(null));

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
                setOnPhone(!window.matchMedia(WIDE).matches);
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

    const change: ChangeValue = (value, details) => {
        if (
            details.reason === HOVER &&
            panel === SEARCH_PANEL &&
            isSearching()
        ) {
            details.cancel();
            return;
        }
        if (details.reason === PRESS_BESIDE) {
            bar.current
                ?.querySelector<HTMLElement>(OPENED)
                ?.focus({ preventScroll: true });
        }
        setOnPhone(!window.matchMedia(WIDE).matches);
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
                <NavigationMenu
                    anchor={bar}
                    className="max-w-none"
                    closeDelay={HOVER_CLOSES_MS}
                    collisionAvoidance={{ align: 'none', side: 'none' }}
                    delay={HOVER_OPENS_MS}
                    onValueChange={change}
                    positionMethod="fixed"
                    render={<div />}
                    sideOffset={({ anchor }) =>
                        anchor.height > HIGH_BAR ? 12 : 8
                    }
                    value={panel}
                >
                    <div
                        className={cn(
                            'flex min-h-14 w-full items-center rounded-pill bg-white ps-4 pe-1.5 shadow-below desktop:min-h-19 desktop:gap-1.5 desktop:ps-[26px] desktop:pe-3 desktop:shadow-float large-text:flex-wrap large-text:justify-end large-text:rounded-[28px] large-text:p-1.5',
                            isMenuOpen && '[anchor-name:--header-bar]',
                            isOpen && 'overflow-hidden overscroll-contain',
                        )}
                        ref={bar}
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
                        >
                            <NavigationMenuList>
                                {items.map((item) => (
                                    <MainItem
                                        isOpen={panel === item.id}
                                        item={item}
                                        key={item.id}
                                    />
                                ))}
                            </NavigationMenuList>
                        </nav>
                        <div className="flex flex-none items-center justify-end gap-0.5 navigation:flex-1 large-text:contents">
                            <LanguagePicker />
                            <SearchButton search={search} />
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
                    </div>
                </NavigationMenu>
            </header>
        </>
    );
}
