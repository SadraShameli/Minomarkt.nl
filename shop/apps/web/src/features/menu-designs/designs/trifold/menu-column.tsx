import type { Id } from '@minomarkt/shared/shapes/basics';
import type { ReactNode } from 'react';

import {
    CategoryGroups,
    Subtitle,
} from '~/features/menu-designs/kit/items/index';
import { DishPhoto } from '~/features/menu-designs/kit/photos';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { cn } from '~/lib/utils';

import { PANEL, TITLE } from './trifold-sheet';

const LISTS = [
    '[--kit-item-price-gap:6px] [--kit-subtitle-size:26px]',
    '[&_[data-slot=item-text]]:tracking-[-0.01em]',
    '[&_[data-slot=size]]:leading-[1.2]',
    '[&_[data-slot=sizes]]:items-baseline [&_[data-slot=sizes]]:pb-px',
    '[&_[data-slot=sizes-start]]:text-[0px] [&_[data-slot=sizes-start]]:leading-[1.2]',
    '[&_[data-slot=category-group]>:first-child>[data-slot=sizes]]:mb-[4px]',
    '[&_[data-slot=category-group]>:first-child>[data-slot=sizes]]:rounded-[3px]',
    '[&_[data-slot=category-group]>:first-child>[data-slot=sizes]]:bg-kit-tint',
    '[&_[data-slot=category-group]>:first-child>[data-slot=sizes]]:pb-0',
    '[&_[data-slot=category-group]>:first-child>[data-slot=sizes]]:shadow-[0_0_0_3px_var(--kit-tint)]',
].join(' ');

interface ColumnLook {
    readonly head: string;
    readonly heading: string;
    readonly panel: string;
    readonly photo: string;
}

const FLAP: ColumnLook = {
    head: 'mb-[4px] pb-[14px]',
    heading: 'flex-col',
    panel: 'px-[22px] pt-[26px] pb-[18px] [--kit-category-gap:calc(18*var(--kit-unit))] [--kit-item-padding:2px]',
    photo: 'size-[56px]',
};

const INSIDE: ColumnLook = {
    head: 'mb-[6px] pb-[5px]',
    heading: 'items-baseline',
    panel: 'px-[18px] pt-[16px] pb-[14px] [--kit-category-gap:calc(24*var(--kit-unit))] [--kit-item-padding:2.4px]',
    photo: 'size-[36px]',
};

interface MenuColumnProps {
    readonly afterFirst?: ReactNode;
    readonly categoryIds: readonly Id[];
    readonly children?: ReactNode;
    readonly excluded: ReadonlySet<Id>;
    readonly isFlap?: boolean;
    readonly menu: MenuIndex;
    readonly subtitle: string;
    readonly title: string;
}

export function MenuColumn({
    afterFirst,
    categoryIds,
    children,
    excluded,
    isFlap = false,
    menu,
    subtitle,
    title,
}: MenuColumnProps) {
    const look = isFlap ? FLAP : INSIDE;
    const heading = title || menu.firstName(categoryIds);

    return (
        <section className={cn(PANEL, LISTS, look.panel)} data-fit-own>
            <header
                className={cn(
                    'flex items-center justify-between gap-[12px] border-b-2 border-kit-accent',
                    look.head,
                )}
            >
                <div className={cn('flex gap-[10px]', look.heading)}>
                    <h2 className={cn('text-[28px]', TITLE)}>{heading}</h2>
                    <Subtitle text={subtitle} />
                </div>
                <DishPhoto
                    className={look.photo}
                    isRound
                    item={menu.firstWithImage(categoryIds)}
                />
            </header>
            <CategoryGroups
                afterFirst={afterFirst}
                categoryIds={categoryIds}
                excluded={excluded}
                hiddenName={heading}
                menu={menu}
            />
            {children}
        </section>
    );
}
