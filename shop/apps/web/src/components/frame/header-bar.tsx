'use client';

import Link from 'next/link';
import {
    type ComponentProps,
    type MouseEvent,
    type ReactNode,
    useEffect,
    useRef,
    useState,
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
import { cn } from '~/lib/utils';

import { HeaderPanel, PANEL_BOX, type ShopVisit } from './header-panel';
import type { NavigationItem } from './navigation';

export interface HeaderBarProps {
    readonly account: ReactNode;
    readonly cartCount: ReactNode;
    readonly items: readonly NavigationItem[];
    readonly logo: ReactNode;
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

export function useStillPage(isOpen: boolean): void {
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
                onClick={(event) => {
                    if (leaveToBrowser(event)) {
                        event.preventBaseUIHandler();
                    } else {
                        event.preventDefault();
                    }
                }}
                render={<a {...linkTarget(item)} />}
            >
                {title}
            </NavigationMenuTrigger>
            <HeaderPanel item={item} visit={visit} />
        </NavigationMenuItem>
    );
}

function SearchButton({ search }: { readonly search: ReactNode }) {
    if (!search) {
        return (
            <Link aria-label="Zoeken" className={ROUND_BUTTON} href="/?s=">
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
                    {search}
                </NavigationMenuContent>
            </NavigationMenuItem>
        </NavigationMenuList>
    );
}

export function HeaderBar({
    account,
    cartCount,
    items,
    logo,
    search,
    shopName,
    visit,
}: HeaderBarProps) {
    const bar = useRef<HTMLDivElement>(null);
    const [panel, setPanel] = useState<string | null>(null);
    const isOpen = panel !== null;
    useStillPage(isOpen);

    useEffect(() => {
        const wide = window.matchMedia(WIDE);
        const close = () => setPanel(null);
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
        setPanel(value);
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
            <header
                className={cn(
                    'fixed top-2.5 z-46 text-primary-950 desktop:top-4 print:hidden',
                    SIDES,
                )}
            >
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
                        className="flex min-h-14 w-full items-center rounded-pill bg-white pr-1.5 pl-4 shadow-float desktop:min-h-19 desktop:gap-1.5 desktop:pr-3 desktop:pl-[26px]"
                        ref={bar}
                    >
                        <Link
                            aria-label={`${shopName}, naar de homepage`}
                            className="mr-auto flex-none tap-target"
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
                        <div className="flex items-center gap-0.5">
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
                            <Link className={ROUND_BUTTON} href="/cart/">
                                <Icon name={IconName.Cart} />
                                <span className="sr-only">Winkelmandje</span>
                                {cartCount}
                            </Link>
                        </div>
                    </div>
                </NavigationMenu>
            </header>
        </>
    );
}
