import type { ComponentProps, ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { cn } from '~/lib/utils';

export const PART_TITLE =
    'text-[27px] leading-none font-extrabold tracking-[-0.02em] text-balance desktop:text-[clamp(32px,2.8vw,40px)]';

export const PARTS = 'grid gap-[11px] desktop:gap-5';

export const PART_TEXT = 'mt-2 max-w-[26em] text-pretty desktop:mt-3';

export function AccountPart({
    children,
    className,
}: {
    readonly children: ReactNode;
    readonly className?: string;
}) {
    return (
        <Enter
            className={cn(
                'grid gap-4 rounded-[24px] bg-white px-4 py-5 desktop:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] desktop:gap-x-[72px] desktop:gap-y-6 desktop:rounded-[32px] desktop:px-12 desktop:pt-11 desktop:pb-12 narrow:gap-x-10 narrow:p-9',
                className,
            )}
            effect={EntranceEffect.Form}
        >
            {children}
        </Enter>
    );
}

export function PartTitle({
    children,
    className,
    ...props
}: ComponentProps<'h2'>) {
    return (
        <h2 className={cn(PART_TITLE, className)} {...props}>
            {children}
        </h2>
    );
}

export function SaveRow({ children }: { readonly children: ReactNode }) {
    return (
        <Enter
            className="mt-[5px] grid desktop:mt-3 desktop:justify-end"
            effect={EntranceEffect.Rise}
        >
            {children}
        </Enter>
    );
}
