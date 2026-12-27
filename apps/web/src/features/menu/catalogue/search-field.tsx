'use client';

import { useEffect, useRef } from 'react';

import { Icon, IconName } from '~/components/icons';
import { useList } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { cn } from '~/lib/utils';

import { showListStart, useCatalogueWish } from './catalogue-wish';
import { addressOfSelection, CatalogueParameter, isFixed } from './selection';

export const SEARCH_LABEL = 'Zoek een gerecht';

const ANY_SITE = 'https://shop.example.test';
const LEAST_KEYBOARD = 100;
const FIELD = 'input[type=search]';

export function CatalogueSearch({
    className,
}: {
    readonly className?: string;
}) {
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
                placeholder: SEARCH_LABEL,
                value: shown.word,
            }}
            url={pathname}
        />
    );
}

function useKeyboardRoom() {
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const view = window.visualViewport;
        const bar = place.current?.closest<HTMLElement>('[data-page-bar]');
        if (!view || !bar) {
            return undefined;
        }
        const lift = (): void => {
            const hidden = window.innerHeight - view.height - view.offsetTop;
            const isKeyboard = view.scale === 1 && hidden > LEAST_KEYBOARD;
            bar.style.setProperty(
                '--keyboard',
                `${isKeyboard ? Math.round(hidden) : 0}px`,
            );
        };
        lift();
        view.addEventListener('resize', lift);
        view.addEventListener('scroll', lift);
        return () => {
            view.removeEventListener('resize', lift);
            view.removeEventListener('scroll', lift);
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
        >
            <CatalogueSearch className="block flex-auto [&_[data-align=inline-end]]:hidden [&_[data-slot=input-group]]:h-(--bar-button) [&_[data-slot=input-group]]:pr-12" />
            <button
                aria-label="Zoeken sluiten"
                className="absolute right-2 grid size-touch flex-none place-items-center rounded-full transition-colors hover:bg-primary-200 focus-visible:rounded-full [&_svg]:size-size-20-22"
                onClick={({ detail }) => close(detail === 0)}
                type="button"
            >
                <Icon name={IconName.Close} />
            </button>
        </div>
    );
}
