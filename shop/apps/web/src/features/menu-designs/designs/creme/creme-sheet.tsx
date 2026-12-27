import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

import { BoardFooter } from '~/features/menu-designs/kit/board-footer';
import { HalalSeal } from '~/features/menu-designs/kit/halal-seal';
import { Subtitle } from '~/features/menu-designs/kit/items/index';
import { DishPhoto, ShopLogo } from '~/features/menu-designs/kit/photos';
import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { Business } from '~/features/menu-designs/menu/business';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

export const CremeBody = {
    Columns: 'columns',
    Feature: 'feature',
    Grill: 'grill',
    Snacks: 'snacks',
} as const;

export type CremeBody = (typeof CremeBody)[keyof typeof CremeBody];

const BODIES: Readonly<Record<CremeBody, string>> = {
    [CremeBody.Columns]:
        'auto-cols-[minmax(0,1fr)] grid-flow-col gap-x-[56px] [--kit-item-price-gap:12px]',
    [CremeBody.Feature]: 'grid-cols-[1fr_720px] gap-[72px]',
    [CremeBody.Grill]: 'grid-cols-[530px_540px_626px] gap-x-[56px]',
    [CremeBody.Snacks]: 'grid-cols-[548px_548px_600px] gap-x-[56px]',
};

interface HeadLook {
    readonly divider: string;
    readonly head: string;
    readonly logo: string;
    readonly photo: string;
    readonly seal: string;
    readonly title: string;
    readonly words: string;
}

const PLAIN: HeadLook = {
    divider: '',
    head: 'pb-[18px]',
    logo: 'h-[88px]',
    photo: '',
    seal: 'size-[120px]',
    title: 'text-[length:calc(80px*var(--kit-title-fit,1))]',
    words: 'gap-[12px]',
};

const WITH_PHOTO: HeadLook = {
    divider: 'h-[132px]',
    head: 'pb-[24px]',
    logo: 'h-[88px]',
    photo: 'size-[188px]',
    seal: 'size-[156px]',
    title: 'text-[length:calc(104px*var(--kit-title-fit,1))]',
    words: 'gap-[20px]',
};

const COMPACT: HeadLook = {
    divider: 'h-[80px]',
    head: 'pb-[12px]',
    logo: 'h-[64px]',
    photo: 'size-[104px]',
    seal: 'size-[96px]',
    title: 'text-[length:calc(68px*var(--kit-title-fit,1))]',
    words: 'gap-[8px]',
};

interface CremeSheetProps {
    readonly body: CremeBody;
    readonly business: Business;
    readonly children: ReactNode;
    readonly eyebrow: string;
    readonly isCompact?: boolean;
    readonly photo?: MenuItem | null;
    readonly title: string;
}

export function CremeSheet({
    body,
    business,
    children,
    eyebrow,
    isCompact = false,
    photo,
    title,
}: CremeSheetProps) {
    const hasPhotoPlace = photo !== undefined;
    const largeLook = hasPhotoPlace ? WITH_PHOTO : PLAIN;
    const look = isCompact ? COMPACT : largeLook;

    return (
        <Sheet className="[--kit-kind-size:34px] [--kit-title-size:38px] [--kit-title-space:6px]">
            <div className="absolute inset-x-[56px] top-[48px] bottom-[140px] flex flex-col gap-[28px]">
                <header
                    className={cn(
                        'flex items-center justify-between gap-[40px] border-b-[3px] border-kit-accent',
                        look.head,
                    )}
                >
                    <div
                        className={cn(
                            'flex min-w-0 flex-[1_1_0%] flex-col',
                            look.words,
                        )}
                    >
                        <h1
                            className={cn(
                                'overflow-hidden pb-[0.1em] font-bold tracking-[-0.03em] whitespace-nowrap text-kit-ink',
                                look.title,
                                'leading-[0.95]',
                            )}
                            data-fit-title
                        >
                            {title}
                        </h1>
                        <Subtitle text={eyebrow} />
                    </div>
                    <div className="flex items-center gap-[32px]">
                        {hasPhotoPlace && (
                            <>
                                <DishPhoto
                                    className={look.photo}
                                    isRound
                                    item={photo}
                                />
                                <span
                                    aria-hidden
                                    className={cn(
                                        'w-[2px] bg-kit-line',
                                        look.divider,
                                    )}
                                />
                            </>
                        )}
                        <ShopLogo
                            business={business}
                            className={cn('block w-auto', look.logo)}
                        />
                        <HalalSeal className={look.seal} />
                    </div>
                </header>
                <div
                    className={cn(
                        'grid min-h-0 flex-[1_1_0%]',
                        BODIES[body],
                    )}
                >
                    {children}
                </div>
            </div>
            <BoardFooter
                business={business}
                className="absolute inset-x-0 bottom-0"
            />
        </Sheet>
    );
}

export const SECTIONS = 'gap-[calc(28px*var(--kit-fit,1))]';

interface CremeColumnProps {
    readonly children: ReactNode;
    readonly className?: string;
}

export function CremeColumn({ children, className }: CremeColumnProps) {
    return (
        <div
            className={cn(
                'flex min-h-0 min-w-0 flex-col overflow-hidden',
                className,
            )}
            data-fit-column
        >
            {children}
        </div>
    );
}
