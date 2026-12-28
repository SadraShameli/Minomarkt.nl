'use client';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { DishLabel } from '@minomarkt/shared/values/catalogue';
import { Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { WAITING_FADE } from '~/components/page/list';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '~/components/ui/empty';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { Toggle } from '~/components/ui/toggle';
import { LABEL_ICONS } from '~/features/menu/dish-labels';
import { Parameter } from '~/lib/parameters';
import { routes } from '~/lib/routes';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import type { CardResult } from './menu-filter-state';
import type { MenuFilterState } from './use-menu-filter';

export const MENU_WORD_ID = 'menu-word';

const FIELD_BUTTON =
    'rounded-full hover:bg-primary-100 focus-visible:rounded-full focus-visible:-outline-offset-3';

export function MenuFilter({
    onSend,
    state,
}: {
    readonly onSend: () => void;
    readonly state: MenuFilterState;
}) {
    const t = useTranslations();
    const placeholder = t('menu.looking');
    const locale = useLocale();
    const input = useRef<HTMLInputElement>(null);
    const { labels, press, send, type, typed } = state;

    return (
        <Enter
            className="grid grid-cols-1 gap-[9px] bg-primary-200 ps-(--menu-left) pe-gutter pt-[calc(var(--radius-panel)+var(--spacing-space-23-28))] pb-space-11-12 desktop:flex desktop:flex-wrap desktop:items-center desktop:gap-x-6 desktop:gap-y-3.5 desktop:pt-[calc(var(--radius-panel)+48px)] desktop:pb-12"
            effect={EntranceEffect.Form}
        >
            <form
                action={localizedPath(routes.search, locale)}
                className="desktop:flex-[0_1_400px]"
                method="get"
                onSubmit={(event) => {
                    event.preventDefault();
                    input.current?.blur();
                    send();
                    onSend();
                }}
                role="search"
            >
                <InputGroup className="h-12 rounded-pill border-0 bg-white px-0.5 desktop:h-14 desktop:px-1.5 has-[>[data-align=inline-end]]:[&>input]:pe-0 has-[>[data-align=inline-start]]:[&>input]:ps-0">
                    <InputGroupAddon className="p-0 has-[>button]:ps-0">
                        <InputGroupButton
                            aria-label={t('frame.search')}
                            className={FIELD_BUTTON}
                            size="icon-xs"
                            type="submit"
                        >
                            <Search />
                        </InputGroupButton>
                    </InputGroupAddon>
                    <InputGroupInput
                        aria-label={placeholder}
                        autoComplete="off"
                        className="px-0 text-16-18 leading-tight font-semibold text-ellipsis large-text:text-[min(18px,6vw)] [&::-webkit-search-cancel-button]:hidden"
                        enterKeyHint="search"
                        id={MENU_WORD_ID}
                        name={Parameter.Word}
                        onChange={({ target }) => type(target.value)}
                        placeholder={placeholder}
                        ref={input}
                        type="search"
                        value={typed}
                    />
                    {typed !== '' && (
                        <InputGroupAddon
                            align="inline-end"
                            className="p-0 has-[>button]:pe-0"
                        >
                            <InputGroupButton
                                aria-label={t('common.clearSearch')}
                                className={FIELD_BUTTON}
                                onClick={() => {
                                    type('');
                                    input.current?.focus({
                                        preventScroll: true,
                                    });
                                }}
                                size="icon-xs"
                            >
                                <X />
                            </InputGroupButton>
                        </InputGroupAddon>
                    )}
                </InputGroup>
            </form>
            <div
                aria-label={t('menu.card.only')}
                className="flex flex-wrap gap-2 [@media(scripting:none)]:hidden"
                role="group"
            >
                {[DishLabel.Vegetarian, DishLabel.Spicy].map((label) => (
                    <Toggle
                        className="h-11 gap-[7px] bg-white px-3.5 text-16-17 hover:bg-primary-100 aria-pressed:hover:bg-primary-950 desktop:h-12 desktop:px-5 desktop:text-16-17 [&>svg]:block [&>svg]:size-size-16-18 [&>svg]:[stroke-width:2.2]"
                        key={label}
                        onPressedChange={() => press(label)}
                        pressed={labels.includes(label)}
                    >
                        {LABEL_ICONS[label]}
                        {t(`common.dish.labels.${label}`)}
                    </Toggle>
                ))}
            </div>
        </Enter>
    );
}

export function MenuResults({
    hasFailed,
    isFiltered,
    isWaiting,
    onClear,
    result,
}: {
    readonly hasFailed: boolean;
    readonly isFiltered: boolean;
    readonly isWaiting: boolean;
    readonly onClear: () => void;
    readonly result: CardResult;
}) {
    const t = useTranslations('menu');
    const { clearLabel, count, text } = result;
    const isEmpty = isFiltered && count === 0;
    const isShown = isFiltered || hasFailed;

    return (
        <div
            className={cn(
                'ps-(--menu-left) pe-gutter',
                isShown &&
                    'pt-[calc(var(--menu-guide)+var(--spacing-space-14-16))] pb-space-16-20',
                isEmpty && 'pt-0',
            )}
        >
            <div
                className={cn(
                    'flex min-h-touch flex-wrap items-center gap-x-space-16-20 gap-y-1 text-[16px] font-bold desktop:text-[18px]',
                    !isShown && 'sr-only',
                )}
            >
                <p
                    aria-busy={isWaiting}
                    className={cn(
                        WAITING_FADE,
                        hasFailed && 'text-primary-800',
                    )}
                    role="status"
                >
                    {hasFailed
                        ? t('card.failed')
                        : isFiltered && unbroken(text)}
                </p>
                {isFiltered && !isEmpty && (
                    <Button
                        className="min-h-touch gap-[7px]"
                        onClick={onClear}
                        size="none"
                        variant="plain"
                    >
                        <span className="link-line">{clearLabel}</span>
                        <X className="size-size-16-18" />
                    </Button>
                )}
            </div>
            {isEmpty && (
                <Enter
                    className="mt-[11px] mb-[37px] bg-white desktop:mt-4 desktop:mb-18"
                    data-bar-rival=""
                    effect={EntranceEffect.Card}
                    render={<Empty />}
                >
                    <EmptyHeader>
                        <EmptyTitle>
                            <h2>{t('noDishes')}</h2>
                        </EmptyTitle>
                        <EmptyDescription>
                            {t('card.wordExample')}
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        <Button onClick={onClear} variant="dark">
                            {clearLabel}
                        </Button>
                    </EmptyContent>
                </Enter>
            )}
        </div>
    );
}
