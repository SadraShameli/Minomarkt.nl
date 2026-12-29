'use client';

import { LANGUAGES, LOCALES } from '@minomarkt/shared/values/locale';
import { CheckIcon, ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef } from 'react';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { LanguageLink } from './language-links';
import { useOpensOnHover } from './use-opens-on-hover';

const LIST_PLACE =
    'supports-[position-area:end]:inset-auto supports-[position-area:end]:my-3 supports-[position-area:end]:max-h-[calc(100%-32px)] supports-[position-area:end]:[position-area:block-end_span-inline-start] supports-[position-area:end]:[position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline] supports-[position-area:end]:[position-try-order:most-height] not-supports-[position-area:end]:m-auto not-supports-[selector(:popover-open)]:absolute not-supports-[selector(:popover-open)]:end-0 not-supports-[selector(:popover-open)]:top-full not-supports-[selector(:popover-open)]:mt-3';

const LIST_LOOK =
    'hidden overflow-y-auto overscroll-contain rounded-corner-24-28 bg-white p-space-9-10 text-16-17 font-medium whitespace-nowrap text-primary-950 opacity-0 shadow-popover transition-[opacity,display,overlay] transition-discrete open:block open:opacity-100 starting:open:opacity-0';

export function LanguagePicker() {
    const t = useTranslations('frame.language');
    const locale = useLocale();
    const listId = useId();
    const button = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const { buttonProps, close, listProps } = useOpensOnHover(button, list);

    return (
        <>
            <Button
                className="h-size-44-52 min-w-touch gap-1 px-space-11-12 text-16-17 max-[379px]:px-1"
                popoverTarget={listId}
                ref={button}
                size="none"
                variant="ghost"
                {...buttonProps}
            >
                <span className="uppercase">{locale}</span>
                <span className="sr-only">
                    {t('current', { language: LANGUAGES[locale].name })}
                </span>
                <ChevronDown aria-hidden className="max-[379px]:hidden" />
            </Button>
            <ul
                aria-label={t('title')}
                className={cn(LIST_PLACE, LIST_LOOK)}
                id={listId}
                popover="auto"
                ref={list}
                {...listProps}
            >
                {LOCALES.map((option) => (
                    <li className="not-first:mt-0.5" key={option}>
                        <LanguageLink
                            className="flex min-h-size-44-48 items-center gap-2 rounded-corner-14-16 px-space-12-14 py-2 hover:bg-primary-100 focus-visible:bg-primary-100 focus-visible:-outline-offset-2"
                            onChoose={close}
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
