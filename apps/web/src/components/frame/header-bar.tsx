'use client';

import { useRender } from '@base-ui/react/use-render';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    type ComponentProps,
    type MouseEvent,
    type ReactElement,
    type ReactNode,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { Icon, IconName } from '~/components/icons';
import { linkTarget } from '~/components/page/arrow-link';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuList,
    NavigationMenuTrigger,
    navigationMenuTriggerStyle,
} from '~/components/ui/navigation-menu';
import { unbroken } from '~/lib/unbroken';
import { useBackCloses } from '~/lib/use-back-closes';
import { cn } from '~/lib/utils';

import { HeaderPanel, PANEL_BOX, type ShopVisit } from './header-panel';
import type { NavigationItem } from './navigation';
import { PhoneMenu } from './phone-menu';

export interface HeaderBarProps {
    readonly account: ReactNode;
    readonly cartCount: ReactNode;
    readonly className?: string;
    readonly contactUrl: string;
    readonly items: readonly NavigationItem[];
    readonly logo: ReactNode;
    readonly render?: ReactElement;
    readonly search: ReactNode;
    readonly shopName: string;
    readonly visit: ShopVisit | null;
}

type ChangeValue = NonNullable<
    ComponentProps<typeof NavigationMenu>['onValueChange']
>;

const SEARCH_PANEL = 'search';
const HOVER = 'trigger-hover';
const PRESS_BESIDE = 'outside-press';
const OPENED = '[aria-expanded="true"]';
const WIDE = '(width >= 1081px)';
const HIGH_BAR = 60;
const PLAIN_LINK = { 'aria-expanded': undefined, role: undefined } as const;
const SEARCH_PAGE = '/?s=';
const STANDS_STILL = ['overflow-hidden', '[scrollbar-gutter:stable]'] as const;

const SIDES =
    'right-3 left-3 desktop:right-[max(16px,calc((100vw-1400px)/2))] desktop:left-[max(16px,calc((100vw-1400px)/2))]';

const ROUND_BUTTON =
    'relative grid size-touch flex-none place-items-center rounded-full transition-colors hover:bg-primary-100 focus-visible:rounded-full aria-expanded:bg-primary-950 aria-expanded:text-white desktop:size-13 [&_svg]:size-size-24';

function leaveToBrowser({
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
}: MouseEvent): boolean {
    return altKey || ctrlKey || metaKey || shiftKey;
}

function neverChanges(): () => void {
    return () => undefined;
}

function useHasScripts(): boolean {
    return useSyncExternalStore(
        neverChanges,
        () => true,
        () => false,
    );
}

function OpeningLink({ children, ...props }: ComponentProps<'a'>) {
    const hasScripts = useHasScripts();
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

function useStillPage(isOpen: boolean): void {
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }
        const { classList } = document.documentElement;
        classList.add(...STANDS_STILL);
        return () => classList.remove(...STANDS_STILL);
    }, [isOpen]);
}

function MainItem({
    item,
    visit,
}: {
    readonly item: NavigationItem;
    readonly visit: ShopVisit | null;
}) {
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
                render={<OpeningLink {...linkTarget(item)} />}
            >
                {title}
            </NavigationMenuTrigger>
            <HeaderPanel item={item} visit={visit} />
        </NavigationMenuItem>
    );
}

function BarPlace({
    children,
    className,
    render,
}: Pick<HeaderBarProps, 'className' | 'render'> & {
    readonly children: ReactNode;
}) {
    return useRender({
        defaultTagName: 'header',
        props: {
            children,
            className: cn(
                'fixed top-2.5 z-46 text-primary-950 desktop:top-4 print:hidden',
                SIDES,
                className,
            ),
        },
        render,
    });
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
    if (!search) {
        return (
            <Link
                aria-label="Zoeken"
                className={ROUND_BUTTON}
                href={SEARCH_PAGE}
            >
                <Icon name={IconName.Search} />
            </Link>
        );
    }

    return (
        <NavigationMenuList render={<div />}>
            <NavigationMenuItem render={<div />} value={SEARCH_PANEL}>
                <NavigationMenuTrigger
                    aria-label="Zoeken"
                    className={cn(ROUND_BUTTON, 'group/search')}
                    hasArrow={false}
                    nativeButton={false}
                    onClick={openHere}
                    render={<OpeningLink href={SEARCH_PAGE} />}
                >
                    <span className="group-aria-expanded/search:hidden">
                        <Icon name={IconName.Search} />
                    </span>
                    <span className="hidden group-aria-expanded/search:block">
                        <Icon name={IconName.Close} />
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
    className,
    contactUrl,
    items,
    logo,
    render,
    search,
    shopName,
    visit,
}: HeaderBarProps) {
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
    useStillPage(isOpen);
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

    const change: ChangeValue = (value, details) => {
        if (details.reason === HOVER) {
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
                    'fixed inset-0 z-45 bg-primary-900/72 transition-[opacity,visibility] duration-300 print:hidden',
                    !isOpen && 'invisible opacity-0',
                )}
                data-slot="header-dim"
                onMouseDown={(event) => event.preventDefault()}
            />
            <BarPlace className={className} render={render}>
                <NavigationMenu
                    anchor={bar}
                    className="max-w-none"
                    collisionAvoidance={{ align: 'none', side: 'none' }}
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
                            'flex min-h-14 w-full items-center rounded-pill bg-white pr-1.5 pl-4 shadow-float desktop:min-h-19 desktop:gap-1.5 desktop:pr-3 desktop:pl-[26px] large-text:flex-wrap large-text:justify-end large-text:rounded-[28px] large-text:p-1.5',
                            isMenuOpen && '[anchor-name:--header-bar]',
                        )}
                        ref={bar}
                    >
                        <Link
                            aria-label={`${shopName}, naar de homepage`}
                            className="tap-target mr-auto min-w-0 large-text:pl-2"
                            href="/"
                        >
                            {logo}
                        </Link>
                        <nav
                            aria-label="Hoofdnavigatie"
                            className="mr-[18px] hidden navigation:block"
                        >
                            <NavigationMenuList>
                                {items.map((item) => (
                                    <MainItem
                                        item={item}
                                        key={item.id}
                                        visit={visit}
                                    />
                                ))}
                            </NavigationMenuList>
                        </nav>
                        <div className="flex flex-none items-center gap-0.5">
                            <SearchButton search={search} />
                            <Link
                                className={cn(
                                    ROUND_BUTTON,
                                    'hidden navigation:grid',
                                )}
                                href="/account/"
                            >
                                <Icon name={IconName.User} />
                                <span className="sr-only">{account}</span>
                            </Link>
                            <Link
                                className={ROUND_BUTTON}
                                href="/cart/"
                                prefetch={false}
                            >
                                <Icon name={IconName.Cart} />
                                <span className="sr-only">Winkelmandje</span>
                                {cartCount}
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
            </BarPlace>
        </>
    );
}
