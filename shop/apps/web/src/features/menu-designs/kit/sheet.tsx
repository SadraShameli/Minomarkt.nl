'use client';

import { type ReactNode, useRef } from 'react';

import { cn } from '~/lib/utils';

import { useFitScale } from './fit/use-fit-scale';

interface SheetProps {
    readonly children: ReactNode;
    readonly className?: string;
}

export function Sheet({ children, className }: SheetProps) {
    const root = useRef<HTMLDivElement>(null);
    useFitScale(root);

    return (
        <div
            className={cn('relative size-full overflow-hidden', className)}
            data-slot="sheet"
            ref={root}
        >
            {children}
        </div>
    );
}
