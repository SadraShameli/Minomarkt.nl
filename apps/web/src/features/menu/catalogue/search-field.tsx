'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { useList } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { Button } from '~/components/ui/button';
import { followKeyboard, keyboardHeight } from '~/lib/follow-page';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { addressOfSelection, CatalogueParameter, isFixed } from './selection';

const ANY_SITE = 'https://shop.example.test';
const LEAST_KEYBOARD = 100;
const FIELD = 'input[type=search]';

export function CatalogueSearch({
    className,
}: {
    readonly className?: string;
}) {
    const t = useTranslations('menu.catalogue');
    const { book, isAsking, shown, wished } = useCatalogueWish();
    const keepsCategories = isAsking || isFixed(wished);
    const { pathname, searchParams } = new URL(
        addressOfSelection(
            {
                ...wished,
                categories: keepsCategories ? wished.categories : [],
                word: '',
            },
            book,
        ),
        ANY_SITE,
    );

    return (
        <ListBar
            className={className}
            fields={Object.fromEntries(searchParams)}
            search={{
                parameter: CatalogueParameter.Word,
                placeholder: t('search'),
                value: shown.word,
            }}
            url={pathname}
        />
    );
}

function useKeyboardRoom() {
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const bar = place.current?.closest<HTMLElement>('[data-page-bar]');
        if (!bar) {
            return undefined;
        }
        const stop = followKeyboard(() => {
            const hidden = keyboardHeight();
            const room = hidden > LEAST_KEYBOARD ? Math.round(hidden) : 0;
            bar.style.setProperty('--keyboard', `${room}px`);
        });
        return () => {
            stop();
            bar.style.removeProperty('--keyboard');
        };
    }, []);

    return place;
}

export function BarSearch({
    className,
    onClose,
    takesFocus,
}: {
    readonly className?: string;
    readonly onClose: (isByKeyboard: boolean) => void;
    readonly takesFocus: boolean;
}) {
    const t = useTranslations('menu.catalogue');
    const { choose, wished } = useCatalogueWish();
    const { isWaiting, setTyping } = useList();
    const place = useKeyboardRoom();

    useEffect(() => {
        if (takesFocus) {
            place.current
                ?.querySelector<HTMLElement>(FIELD)
                ?.focus({ preventScroll: true });
        }
    }, [place, takesFocus]);

    useEffect(() => {
        if (
            !isWaiting &&
            place.current?.contains(document.activeElement) === true
        ) {
            showListStart(false);
        }
    }, [isWaiting, place]);

    const close = (isByKeyboard: boolean): void => {
        setTyping(false);
        onClose(isByKeyboard);
        if (wished.word !== '') {
            choose({ ...wished, word: '' });
        }
    };

    return (
        <div
            className={cn(
                'flex items-center rounded-[inherit] bg-white',
                className,
            )}
            onKeyDown={(event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    close(true);
                }
            }}
            ref={place}
            role="presentation"
        >
            <CatalogueSearch className="block flex-auto [&_[data-align=inline-end]]:hidden [&_[data-slot=input-group]]:h-(--bar-button) [&_[data-slot=input-group]]:pe-12" />
            <Button
                aria-label={t('closeSearch')}
                className="absolute end-2 hover:bg-primary-200 large-text:min-h-touch"
                onClick={({ detail }) => close(detail === 0)}
                size="icon-xs"
                variant="ghost"
            >
                <X />
            </Button>
        </div>
    );
}
