import type { ReactNode } from 'react';

import { KnownGroup } from '~/features/menu-designs/menu/fact';
import {
    type MenuItem,
    optionValues,
    sizeColumns,
} from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';
import { cn } from '~/lib/utils';

import { ChipList, ItemList, SizeHeader } from './items';

const NOTE_LETTERS =
    'text-[length:max(var(--kit-letter-min),calc(22*var(--kit-fit-unit)))] font-medium text-kit-quiet';

interface BoxProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly isRaised?: boolean;
}

export function Box({ children, className, isRaised = false }: BoxProps) {
    return (
        <div
            className={cn(
                'mt-[calc(24*var(--kit-fit-unit))] flex flex-col rounded-[calc(20*var(--kit-fit-unit))] px-[calc(20*var(--kit-fit-unit))] pt-[calc(14*var(--kit-fit-unit))] pb-[calc(10*var(--kit-fit-unit))]',
                isRaised ? 'bg-kit-raised' : 'bg-kit-tint',
                className,
            )}
            data-slot="box"
        >
            {children}
        </div>
    );
}

function BoxTitle({ title }: { readonly title: string }) {
    return (
        <span className="text-[length:max(var(--kit-letter-min),calc(var(--kit-box-title-size,24px)*var(--kit-fit,1)*var(--kit-scale,1)))] leading-[1.2] font-bold text-kit-heading">
            {title}
        </span>
    );
}

interface ItemBoxProps {
    readonly isRaised?: boolean;
    readonly items: readonly MenuItem[];
    readonly title: string;
}

export function ItemBox({ isRaised = false, items, title }: ItemBoxProps) {
    if (items.length === 0) {
        return null;
    }
    const columns = sizeColumns(items);

    return (
        <Box isRaised={isRaised}>
            <SizeHeader columns={columns}>
                <BoxTitle title={title} />
            </SizeHeader>
            <ItemList columns={columns} items={items} />
        </Box>
    );
}

interface SideTitleBoxProps extends ItemBoxProps {
    readonly note?: string;
}

export function SideTitleBox({
    isRaised = false,
    items,
    note = '',
    title,
}: SideTitleBoxProps) {
    if (items.length === 0) {
        return null;
    }

    return (
        <Box
            className="grid grid-cols-[auto_1fr] items-center gap-x-[calc(24*var(--kit-fit-unit))] px-[calc(24*var(--kit-fit-unit))] py-[calc(14*var(--kit-fit-unit))] [--kit-item-padding:calc(6*var(--kit-unit))]"
            isRaised={isRaised}
        >
            <span className="flex flex-col gap-[calc(4*var(--kit-fit-unit))]">
                <BoxTitle title={title} />
                {note !== '' && (
                    <span
                        className={cn(
                            NOTE_LETTERS,
                            'max-w-[calc(140*var(--kit-fit-unit))] leading-[1.25]',
                        )}
                    >
                        {note}
                    </span>
                )}
            </span>
            <div className="min-w-0">
                <ItemList items={items} />
            </div>
        </Box>
    );
}

interface DarkPanelProps {
    readonly children: ReactNode;
    readonly intro?: string;
    readonly photo?: ReactNode;
    readonly title: string;
}

export function DarkPanel({
    children,
    intro = '',
    photo,
    title,
}: DarkPanelProps) {
    return (
        <section
            className="flex flex-col gap-[calc(18*var(--kit-fit-unit))] rounded-[calc(28*var(--kit-fit-unit))] bg-kit-panel px-[calc(36*var(--kit-fit-unit))] py-[calc(30*var(--kit-fit-unit))] text-kit-ink [--kit-item-padding:calc(7*var(--kit-unit))]"
            data-kit-panel
        >
            <div className="flex items-center justify-between gap-[calc(28*var(--kit-fit-unit))]">
                <div className="flex flex-col gap-[calc(14*var(--kit-fit-unit))]">
                    <h2 className="text-[length:max(var(--kit-letter-min),calc(34*var(--kit-fit-unit)))] leading-[1.1] font-bold text-kit-heading">
                        {title}
                    </h2>
                    {intro !== '' && (
                        <p className={cn(NOTE_LETTERS, 'leading-[1.35]')}>
                            {intro}
                        </p>
                    )}
                </div>
                {photo}
            </div>
            {children}
        </section>
    );
}

export function GlazePanel({
    items,
    title,
}: Pick<ItemBoxProps, 'items' | 'title'>) {
    return (
        items.length > 0 && (
            <DarkPanel title={title}>
                <ItemList items={items} />
                <ChipList
                    names={optionValues(items, KnownGroup.Glaze).map(
                        ({ label }) => label,
                    )}
                    title={word('choose_glaze')}
                />
            </DarkPanel>
        )
    );
}
