'use client';

import { useTranslations } from 'next-intl';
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
    const t = useTranslations('menu.catalogue');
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
                <DrawerHeader className="min-h-[calc(var(--spacing-space-14-16)+var(--spacing-size-44-48)+8px)] pt-space-14-16 pb-2">
                    <DrawerTitle
                        className="text-25-30 leading-[0.88] outline-none"
                        ref={title}
                        tabIndex={-1}
                    >
                        {t('categories')}
                    </DrawerTitle>
                </DrawerHeader>
                <DrawerBody className="no-scrollbar px-space-12-14 pb-[calc(var(--spacing-space-16-18)+env(safe-area-inset-bottom,0px))]">
                    <nav aria-label={t('category')}>
                        <CategoryRows
                            linkClassName="min-h-size-44-52 grid-cols-[38px_minmax(0,1fr)_auto] gap-space-12-14 rounded-corner-14-16 py-[7px] pe-space-16-18 ps-space-8-9 text-17-19 [&>span:last-child]:text-15-16 [@media(max-height:700px)]:min-h-size-44-50"
                            markerClassName="rounded-corner-14-16 transition-none"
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
