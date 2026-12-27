import type { ReactNode } from 'react';

import { Sheet } from '~/features/menu-designs/kit/sheet';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';
import { cn } from '~/lib/utils';

import type { InsideLayout, TrifoldValues } from './inside-layout';

export const PANEL = 'relative flex h-[794px] min-h-0 flex-col overflow-hidden';

export const TITLE =
    'leading-[0.95] font-bold tracking-[-0.03em] text-balance text-kit-ink rtl:leading-[1.15]';

export interface TrifoldSideProps {
    readonly layout: InsideLayout;
    readonly menu: MenuIndex;
    readonly values: TrifoldValues;
}

interface TrifoldSheetProps {
    readonly children: ReactNode;
    readonly className?: string;
}

export function TrifoldSheet({ children, className }: TrifoldSheetProps) {
    return (
        <Sheet
            className={cn(
                'grid grid-cols-[374px_375px_374px] [--kit-item-leading:1.02] [--kit-item-meta-leading:1.06] [--kit-scale:0.47]',
                className,
            )}
        >
            {children}
        </Sheet>
    );
}
