'use client';

import {
    Direction,
    directionOf,
    LANGUAGES,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { CheckIcon, ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ToggleEvent, useId, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { LanguageLink } from './language-links';

const LIST_PLACE =
    'fixed inset-auto mt-3 max-h-[calc(100%-20px)] [position-anchor:--language-picker] [position-area:block-end_span-inline-start] not-supports-[position-area:end]:end-(--list-end) not-supports-[position-area:end]:top-(--list-top) not-supports-[position-area:end]:max-h-[calc(100%-var(--list-top)-20px)]';

const LIST_LOOK =
    'hidden overflow-y-auto overscroll-contain rounded-corner-24-28 bg-white p-space-9-10 text-16-17 font-medium whitespace-nowrap text-primary-950 opacity-0 shadow-popover transition-[opacity,display,overlay] transition-discrete open:block open:opacity-100 starting:open:opacity-0';

export function LanguagePicker() {
    const t = useTranslations('frame.language');
    const locale = useLocale();
    const listId = useId();
    const button = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const [isOpen, setIsOpen] = useState(false);

    const follow = ({
        currentTarget: { style },
        newState,
    }: ToggleEvent<HTMLUListElement>): void => {
        setIsOpen(newState === 'open');
        if (button.current) {
            const { bottom, left, right } =
                button.current.getBoundingClientRect();
            const end =
                directionOf(locale) === Direction.RightToLeft
                    ? left
                    : document.documentElement.clientWidth - right;
            style.setProperty('--list-top', `${bottom}px`);
            style.setProperty('--list-end', `${end}px`);
        }
    };

    return (
        <>
            <Button
                aria-expanded={isOpen}
                aria-label={t('current', { language: LANGUAGES[locale].name })}
                className="h-size-44-52 min-w-touch gap-1 px-space-11-12 text-16-17 [anchor-name:--language-picker] max-[379px]:px-1 noscript:hidden"
                popoverTarget={listId}
                ref={button}
                size="none"
                variant="ghost"
            >
                <span className="uppercase">{locale}</span>
                <ChevronDown aria-hidden className="max-[379px]:hidden" />
            </Button>
            <ul
                aria-label={t('title')}
                className={cn(LIST_PLACE, LIST_LOOK)}
                id={listId}
                onBeforeToggle={follow}
                popover="auto"
                ref={list}
            >
                {LOCALES.map((option) => (
                    <li className="not-first:mt-0.5" key={option}>
                        <LanguageLink
                            className="flex min-h-size-44-48 items-center gap-2 rounded-corner-14-16 px-space-12-14 py-2 hover:bg-primary-100 focus-visible:bg-primary-100 focus-visible:-outline-offset-2"
                            onChoose={() => list.current?.hidePopover()}
                            option={option}
                        >
                            {LANGUAGES[option].name}
                            {option === locale && (
                                <CheckIcon
                                    aria-hidden
                                    className="ms-auto size-size-20-22"
                                />
                            )}
                        </LanguageLink>
                    </li>
                ))}
            </ul>
        </>
    );
}
