'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ArrowLink, linkTarget } from '~/components/page/arrow-link';
import {
    NavigationMenuAction,
    NavigationMenuContent,
    NavigationMenuLink,
} from '~/components/ui/navigation-menu';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { isCurrent, type NavigationItem, PanelLayout } from './navigation';
import { PanelPictures, usePanelPictures } from './panel-pictures';

export interface ShopVisit {
    readonly address: string;
    readonly hours: string;
}

export const PANEL_BOX =
    'max-h-[calc(100dvh-64px-max(122px,var(--keyboard,0px)+24px)-var(--list-cut,0px))] overflow-x-hidden overflow-y-auto overscroll-contain px-[23px] pt-3 pb-[23px] [scrollbar-color:currentColor_transparent] [scrollbar-gutter:stable_both-edges] [scrollbar-width:thin] desktop:max-h-[calc(100dvh-120px-var(--keyboard,0px)-var(--list-cut,0px))] desktop:px-12 desktop:py-11 desktop:[@media(max-height:499px)]:pt-5 desktop:[@media(max-height:499px)]:pb-6';

const LARGE = 'text-[clamp(21px,calc(4vw-22px),34px)]';

const LINKS: Readonly<Record<PanelLayout, string>> = {
    [PanelLayout.Bundles]: 'grid-flow-col grid-rows-[repeat(6,auto)]',
    [PanelLayout.Dishes]: `grid-flow-col grid-rows-[repeat(5,auto)] ${LARGE}`,
    [PanelLayout.Menu]: 'grid-flow-col grid-rows-[repeat(9,auto)]',
    [PanelLayout.Shop]: `grid-cols-[minmax(0,1fr)] ${LARGE}`,
};

const LINK_ROOM: Readonly<Record<PanelLayout, string>> = {
    [PanelLayout.Bundles]: 'py-2',
    [PanelLayout.Dishes]: 'py-2',
    [PanelLayout.Menu]: 'py-[5px]',
    [PanelLayout.Shop]: 'py-1.5',
};

const DARK_LAYOUTS: ReadonlySet<PanelLayout> = new Set([
    PanelLayout.Bundles,
    PanelLayout.Shop,
]);

const DARK =
    'bg-primary-950 text-primary-200 [--focus-ring:var(--color-primary-200)]';

export function HeaderPanel({
    item,
    visit,
}: {
    readonly item: NavigationItem;
    readonly visit: ShopVisit | null;
}) {
    const pathname = usePathname();
    const { layout, links, overview } = item;
    const photos = [
        ...new Map(
            links.flatMap(({ photo }) =>
                photo ? [[photo.id, photo] as const] : [],
            ),
        ).values(),
    ];
    const { follow, place } = usePanelPictures(photos[0]?.id ?? null);

    return (
        <NavigationMenuContent
            className={cn(
                PANEL_BOX,
                'w-(--anchor-width) bg-primary-200 text-primary-950',
                DARK_LAYOUTS.has(layout) && DARK,
            )}
            data-layout={layout}
        >
            <div className="grid min-h-[max(var(--picture-size),calc(9*(1.05*var(--menu-letter)+10px)+68px))] grid-cols-[minmax(0,1fr)_var(--picture-size)] items-center gap-space-33-40 [--menu-letter:clamp(18px,calc(2.4vw-7px),27px)] [--picture-size:min(46svh,34vw,430px)]">
                <div>
                    <ul
                        className={cn(
                            '-ml-space-12-14 grid auto-cols-[minmax(0,max-content)] gap-x-space-26-32 text-(length:--menu-letter)',
                            LINKS[layout],
                        )}
                    >
                        {links.map((link) => (
                            <li key={`${link.url} ${link.title}`}>
                                <NavigationMenuLink
                                    active={isCurrent(link.url, pathname)}
                                    className={cn(
                                        'text-[1em]',
                                        LINK_ROOM[layout],
                                    )}
                                    closeOnClick
                                    onFocus={({ currentTarget }) =>
                                        follow(
                                            currentTarget,
                                            link.photo?.id ?? null,
                                        )
                                    }
                                    onPointerEnter={({ currentTarget }) =>
                                        follow(
                                            currentTarget,
                                            link.photo?.id ?? null,
                                        )
                                    }
                                    render={<Link {...linkTarget(link)} />}
                                >
                                    {unbroken(link.title)}
                                </NavigationMenuLink>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-space-20-24 flex items-center justify-between gap-space-33-40">
                        <NavigationMenuAction
                            render={
                                <ArrowLink
                                    link={{ ...item, title: overview }}
                                />
                            }
                        />
                        {layout === PanelLayout.Shop && visit && (
                            <p className="text-16-17 leading-[1.3]">
                                {unbroken(visit.address)}
                                {visit.hours && (
                                    <>
                                        <br />
                                        {unbroken(visit.hours)}
                                    </>
                                )}
                            </p>
                        )}
                    </div>
                </div>
                <div>
                    {photos.length > 0 && (
                        <PanelPictures photos={photos} place={place} />
                    )}
                </div>
            </div>
        </NavigationMenuContent>
    );
}
