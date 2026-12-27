'use client';

import { useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import {
    Drawer,
    DrawerBody,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
} from '~/components/ui/drawer';

import { showListStart } from './catalogue-wish';
import { CategoryRows, type ShownCategoryRow } from './category-list';

interface CategoryDrawerProps {
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly rows: readonly ShownCategoryRow[];
}

const CHOICE_SHOWN_MS = 260;

export function CategoryDrawer({
    isOpen,
    onOpenChange,
    rows,
}: CategoryDrawerProps) {
    const title = useRef<HTMLHeadingElement>(null);

    const closeAfterChoice = (): void => {
        showListStart(true);
        window.setTimeout(
            () => onOpenChange(false),
            hasReducedMotion() ? 0 : CHOICE_SHOWN_MS,
        );
    };

    return (
        <Drawer onOpenChange={onOpenChange} open={isOpen}>
            <DrawerContent initialFocus={title} tone="dark">
                <DrawerHeader className="min-h-[calc(var(--spacing-space-16)+var(--spacing-size-48)+8px)] pt-space-16 pb-2">
                    <DrawerTitle
                        className="text-30 leading-[0.88] outline-none"
                        ref={title}
                        tabIndex={-1}
                    >
                        Categorieën
                    </DrawerTitle>
                </DrawerHeader>
                <DrawerBody className="no-scrollbar px-space-14 pb-[calc(var(--spacing-space-18)+env(safe-area-inset-bottom,0px))]">
                    <nav aria-label="Categorie">
                        <CategoryRows
                            linkClassName="min-h-size-52 grid-cols-[38px_minmax(0,1fr)_auto] gap-space-14 rounded-corner-16 py-[7px] pr-space-18 pl-space-9 text-19 [&>span:last-child]:text-16 [@media(max-height:700px)]:min-h-size-50"
                            markerClassName="rounded-corner-16 transition-none"
                            onChoose={closeAfterChoice}
                            rowClassName="transition-[opacity,translate] delay-(--row-wait) duration-420 ease-soft motion-reduce:transition-none starting:translate-y-6 starting:opacity-0"
                            rows={rows}
                        />
                    </nav>
                </DrawerBody>
            </DrawerContent>
        </Drawer>
    );
}
