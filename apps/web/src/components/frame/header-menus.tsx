'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { useLocale, useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ReactNode,
    type Ref,
    useCallback,
    useEffect,
    useEffectEvent,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';

import { linkTarget } from '~/components/page/arrow-link';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuList,
    NavigationMenuTrigger,
} from '~/components/ui/navigation-menu';
import { routes } from '~/lib/routes';
import { typeInto } from '~/lib/type-into';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { HeaderPanel } from './header-panel';
import {
    EARLY_FIELD_MARK,
    leaveToBrowser,
    LinkItem,
    SEARCH_LOOK,
    SEARCH_PANEL,
    SearchIcons,
} from './header-parts';
import { HOVER_CLOSES_MS, HOVER_OPENS_MS } from './hover-times';
import type { NavigationItem } from './navigation';
import { PANEL_BOX } from './panel-box';

const HIGH_BAR = 60;
const EARLY_FIELD = `[${EARLY_FIELD_MARK}]`;

export type ChangePanel = NonNullable<
    ComponentProps<typeof NavigationMenu>['onValueChange']
>;

interface HeaderMenusProps {
    readonly bar: HTMLElement;
    readonly items: readonly NavigationItem[];
    readonly menuPlace: HTMLElement;
    readonly onChange: ChangePanel;
    readonly panel: string | null;
    readonly search: ReactNode;
    readonly searchPlace: HTMLElement;
}

function linksIn(places: readonly HTMLElement[]): HTMLElement[] {
    return places.flatMap((place) => [
        ...place.querySelectorAll<HTMLElement>('a'),
    ]);
}

function focusedAddress(places: readonly HTMLElement[]): string | null {
    return (
        linksIn(places)
            .find((link) => link === document.activeElement)
            ?.getAttribute('href') ?? null
    );
}

function earlyLetters(): string {
    return document.querySelector<HTMLInputElement>(EARLY_FIELD)?.value ?? '';
}

function OpeningLink({ children, ...props }: ComponentProps<'a'>) {
    return (
        <a data-press-waits="" {...props}>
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
    if (item.links.length === 0) {
        return <LinkItem item={item} />;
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
                {unbroken(item.title)}
            </NavigationMenuTrigger>
            <HeaderPanel isOpen={isOpen} item={item} />
        </NavigationMenuItem>
    );
}

interface SearchProps {
    readonly children: ReactNode;
    readonly letters: string;
    readonly onTaken: () => void;
}

function SearchPlace({ children, letters, onTaken }: SearchProps) {
    const place = useRef<HTMLDivElement>(null);

    const start = useEffectEvent(() => {
        const field = place.current?.querySelector('input');
        field?.focus({ preventScroll: true });
        field?.select();
        if (field && letters !== '') {
            typeInto(field, letters);
            onTaken();
        }
    });
    useEffect(() => start(), []);

    return <div ref={place}>{children}</div>;
}

function SearchButton(search: SearchProps) {
    const t = useTranslations('frame');
    const locale = useLocale();

    return (
        <NavigationMenuList render={<div />}>
            <NavigationMenuItem render={<div />} value={SEARCH_PANEL}>
                <NavigationMenuTrigger
                    aria-label={t('search')}
                    className={SEARCH_LOOK}
                    hasArrow={false}
                    nativeButton={false}
                    onClick={openHere}
                    render={
                        <OpeningLink
                            href={localizedPath(routes.search, locale)}
                        />
                    }
                >
                    <SearchIcons />
                </NavigationMenuTrigger>
                <NavigationMenuContent
                    className={cn(PANEL_BOX, 'w-(--anchor-width)')}
                >
                    <SearchPlace {...search} />
                </NavigationMenuContent>
            </NavigationMenuItem>
        </NavigationMenuList>
    );
}

function InBar({
    bar,
    children,
    ref,
}: {
    readonly bar: HTMLElement;
    readonly children?: ReactNode;
    readonly ref?: Ref<HTMLElement>;
}) {
    useImperativeHandle(ref, () => bar, [bar]);

    return children;
}

export function HeaderMenus({
    bar,
    items,
    menuPlace,
    onChange,
    panel,
    search,
    searchPlace,
}: HeaderMenusProps) {
    const [focused] = useState(() => focusedAddress([menuPlace, searchPlace]));
    const [letters, setLetters] = useState(earlyLetters);
    const [isPlaced, setIsPlaced] = useState(false);

    const place = useCallback(
        (list: HTMLElement | null) => {
            if (list === null) {
                return;
            }
            const link = linksIn([menuPlace, searchPlace]).find(
                (one) => one.getAttribute('href') === focused,
            );
            link?.focus({ preventScroll: true });
            setIsPlaced(true);
        },
        [focused, menuPlace, searchPlace],
    );

    return (
        <NavigationMenu
            anchor={bar}
            closeDelay={HOVER_CLOSES_MS}
            collisionAvoidance={{ align: 'none', side: 'none' }}
            delay={HOVER_OPENS_MS}
            onValueChange={onChange}
            positionMethod="fixed"
            render={<InBar bar={bar} />}
            sideOffset={({ anchor }) => (anchor.height > HIGH_BAR ? 12 : 8)}
            value={isPlaced ? panel : null}
        >
            {createPortal(
                <NavigationMenuList ref={place}>
                    {items.map((item) => (
                        <MainItem
                            isOpen={panel === item.id}
                            item={item}
                            key={item.id}
                        />
                    ))}
                </NavigationMenuList>,
                menuPlace,
            )}
            {createPortal(
                <SearchButton letters={letters} onTaken={() => setLetters('')}>
                    {search}
                </SearchButton>,
                searchPlace,
            )}
        </NavigationMenu>
    );
}
