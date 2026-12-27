'use client';

import type { Photo as PhotoView } from '@minomarkt/shared/shapes/catalogue';
import { MapPin, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ArrowLink, linkTarget } from '~/components/page/arrow-link';
import { ButtonLink } from '~/components/page/button-link';
import { Photo } from '~/components/photo/photo';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import { buttonVariants } from '~/components/ui/button';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '~/components/ui/sheet';
import { Link, usePathname } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { PANEL_BOX } from './header-panel';
import {
    isCurrent,
    type NavigationItem,
    type NavigationLink,
    PanelLayout,
} from './navigation';

export interface PhoneMenuProps {
    readonly account: ReactNode;
    readonly contactUrl: string;
    readonly isOpen: boolean;
    readonly items: readonly NavigationItem[];
    readonly onOpenChange: (isOpen: boolean) => void;
}

const PICTURED: ReadonlySet<PanelLayout> = new Set([
    PanelLayout.Bundles,
    PanelLayout.Dishes,
]);

const TITLE =
    '-mx-space-11-12 px-[11px] py-[17px] text-[23px] leading-none font-extrabold tracking-[-0.02em] focus-visible:-outline-offset-6 desktop:px-3 desktop:py-3.5 desktop:text-[32px] desktop:tracking-[-0.03em] [&>svg]:size-5 desktop:[&>svg]:size-[26px]';

const LINK =
    'flex min-h-touch items-center text-[16px] leading-[1.15] font-bold desktop:min-h-12 desktop:text-[21px]';

const DISH_LINK =
    'gap-3 text-[17px] desktop:min-h-[58px] desktop:gap-4 desktop:text-[25px]';

const CURRENT = '[&>span:last-child]:bg-[length:100%_2px]';

function SmallPhoto({ photo }: { readonly photo: PhotoView }) {
    return (
        <span className="relative size-9 flex-none overflow-clip rounded-[10px] bg-primary-950/10 desktop:size-12 desktop:rounded-[14px]">
            <Photo
                boxShape={1}
                photo={{ ...photo, alternativeText: '' }}
                sizes="(width < 801px) 36px, 48px"
            />
        </span>
    );
}

function MenuLink({
    close,
    hasPhotos,
    link,
}: {
    readonly close: () => void;
    readonly hasPhotos: boolean;
    readonly link: NavigationLink;
}) {
    const isHere = isCurrent(link.url, usePathname());

    return (
        <Link
            aria-current={isHere ? 'page' : undefined}
            className={cn(LINK, hasPhotos && DISH_LINK, isHere && CURRENT)}
            onClick={close}
            {...linkTarget(link)}
        >
            {hasPhotos && link.photo && <SmallPhoto photo={link.photo} />}
            <span className="link-line">{unbroken(link.title)}</span>
        </Link>
    );
}

function Group({
    close,
    item,
}: {
    readonly close: () => void;
    readonly item: NavigationItem;
}) {
    return (
        <AccordionItem value={item.id}>
            <AccordionTrigger className={TITLE}>
                {unbroken(item.title)}
            </AccordionTrigger>
            <AccordionContent className="max-w-none pb-space-16-18 desktop:pe-0 desktop:pb-space-16-18">
                <ul>
                    {item.links.map((link) => (
                        <li key={`${link.url} ${link.title}`}>
                            <MenuLink
                                close={close}
                                hasPhotos={PICTURED.has(item.layout)}
                                link={link}
                            />
                        </li>
                    ))}
                    <li>
                        <ArrowLink
                            className={LINK}
                            link={{ ...item, title: item.overview }}
                            onClick={close}
                        />
                    </li>
                </ul>
            </AccordionContent>
        </AccordionItem>
    );
}

function PlainItem({
    close,
    item,
}: {
    readonly close: () => void;
    readonly item: NavigationItem;
}) {
    return (
        <div className="border-b-2 border-(--questions-line)">
            <Link
                className={cn(TITLE, 'flex')}
                onClick={close}
                {...linkTarget(item)}
            >
                <span className="link-line">{unbroken(item.title)}</span>
            </Link>
        </div>
    );
}

const BUTTON =
    "h-size-44-52 shrink px-space-11-12 text-16-17 text-primary-200 desktop:h-14 desktop:text-[18px] [&_svg:not([class*='size-'])]:size-size-20-22";

export function PhoneMenu({
    account,
    contactUrl,
    isOpen,
    items,
    onOpenChange,
}: PhoneMenuProps) {
    const t = useTranslations('frame');
    const close = () => onOpenChange(false);

    return (
        <Sheet modal={false} onOpenChange={onOpenChange} open={isOpen}>
            <SheetTrigger
                className={cn(
                    buttonVariants({ size: 'nav', variant: 'dark' }),
                    'ms-[clamp(4px,calc(20vw-49px),11px)] text-16-17 max-[349px]:px-[13px] desktop:ms-3.5 desktop:px-6 desktop:text-[19px] navigation:hidden noscript:hidden large-text:ms-0 large-text:px-1.5 large-text:text-[15px]',
                )}
            >
                <span className="grid justify-items-center *:[grid-area:1/1]">
                    <span className={cn(isOpen && 'invisible')}>
                        {t('menu')}
                    </span>
                    <span className={cn(!isOpen && 'invisible')}>
                        {t('close')}
                    </span>
                </span>
            </SheetTrigger>
            <SheetContent
                className={PANEL_BOX}
                hasOverlay={false}
                initialFocus={false}
                showCloseButton={false}
                side="header"
            >
                <SheetTitle className="sr-only">{t('menu')}</SheetTitle>
                <nav
                    aria-label={t('menu')}
                    className="[--questions-line:--alpha(var(--color-primary-950)/24%)]"
                >
                    <Accordion className="border-t-0">
                        {items.map((item) =>
                            item.links.length === 0 ? (
                                <PlainItem
                                    close={close}
                                    item={item}
                                    key={item.id}
                                />
                            ) : (
                                <Group
                                    close={close}
                                    item={item}
                                    key={item.id}
                                />
                            ),
                        )}
                    </Accordion>
                    <div className="mt-[23px] grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-[11px] desktop:mt-6 desktop:gap-2.5 large-text:grid-flow-row">
                        <ButtonLink
                            className={BUTTON}
                            href={routes.account.index}
                            onClick={close}
                            variant="dark"
                        >
                            <User />
                            {account}
                        </ButtonLink>
                        <ButtonLink
                            className={BUTTON}
                            href={contactUrl}
                            onClick={close}
                            variant="dark"
                        >
                            <MapPin />
                            {t('contact')}
                        </ButtonLink>
                    </div>
                </nav>
            </SheetContent>
        </Sheet>
    );
}
