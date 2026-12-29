'use client';

import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ReactNode,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from '~/components/ui/input-group';
import { Link } from '~/lib/i18n/navigation';
import { pixelsOf } from '~/lib/pixels-of';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { askedValue, ListStep, useList } from './list';

export interface ListSearch {
    readonly parameter: string;
    readonly placeholder: string;
    readonly value: string;
}

export interface ListChoice {
    readonly count?: number;
    readonly isActive: boolean;
    readonly isAvailable: boolean;
    readonly label: string;
    readonly picture?: ReactNode;
    readonly url: string;
    readonly value: string;
}

export interface ListChoices {
    readonly items: readonly ListChoice[];
    readonly label: string;
    readonly look?: { readonly choice: string; readonly row: string };
    readonly opensResults?: boolean;
    readonly parameter: string;
}

export interface ListBarProps {
    readonly choices?: ListChoices;
    readonly className?: string | undefined;
    readonly fields?: Readonly<Record<string, string>>;
    readonly search?: ListSearch;
    readonly url: string;
}

const TYPING_PAUSE = 300;
const NEARLY_THERE = 56;
const SEPARATOR = ',';

const FIELD_COLORS =
    '[--list-field-hover:var(--color-primary-200)] [--list-field:var(--color-primary-100)] in-data-[tone=light]:[--list-field:var(--color-white)] in-data-[tone=sand]:[--list-field:var(--color-white)]';

const FIELD =
    'h-12 rounded-pill border-0 has-[>[data-align=inline-end]]:[&>input]:pe-0 has-[>[data-align=inline-start]]:[&>input]:ps-0 bg-(--list-field) px-0.5 has-[[data-slot=input-group-control]:focus-visible]:shadow-[0_0_0_2px_var(--color-primary-600)] has-[[data-slot=input-group-control]:focus-visible]:outline-offset-2 desktop:h-14 desktop:flex-[0_1_var(--list-search,340px)] desktop:px-1.5';

const FIELD_BUTTON =
    'rounded-full hover:bg-(--list-field-hover) focus-visible:rounded-full focus-visible:-outline-offset-3';

function activeValue({ items }: ListChoices): string {
    return items
        .filter(({ isActive, value }) => isActive && value !== '')
        .map(({ value }) => value)
        .join(SEPARATOR);
}

function valuesOf(active: string): string[] {
    return active.split(SEPARATOR).filter(Boolean);
}

function withValue(address: string, parameter: string, value: string): string {
    const url = new URL(address, window.location.href);
    if (value === '') {
        url.searchParams.delete(parameter);
    } else {
        url.searchParams.set(parameter, value);
    }
    return `${url.pathname}${url.search}`;
}

function showInRow(row: HTMLElement, choice: HTMLElement): void {
    const { clientWidth, scrollLeft, scrollWidth } = row;
    const isMirrored = getComputedStyle(row).direction === 'rtl';
    const edge = pixelsOf(getComputedStyle(row).paddingInlineStart);
    const { offsetWidth } = choice;
    const scrolled = Math.abs(scrollLeft);
    const start = isMirrored
        ? clientWidth - choice.offsetLeft - offsetWidth
        : choice.offsetLeft;
    const isCut =
        start < scrolled + edge ||
        start + offsetWidth > scrolled + clientWidth - edge;
    if (scrollWidth <= clientWidth || !isCut) {
        return;
    }
    const end = scrollWidth - clientWidth;
    const middle = start - (clientWidth - offsetWidth) / 2;
    const isNearEnd = end - middle < NEARLY_THERE;
    const isNearStart = middle < NEARLY_THERE;
    const goal = isNearEnd ? end : isNearStart ? 0 : middle;
    row.scrollTo({
        behavior: hasReducedMotion() ? 'instant' : 'smooth',
        left: isMirrored ? -goal : goal,
    });
}

function useChosenInView(row: RefObject<HTMLElement | null>, active: string) {
    const shown = useRef(active);

    useEffect(() => {
        const before = valuesOf(shown.current);
        shown.current = active;
        const values = valuesOf(active);
        const chosen = values.find((value) => !before.includes(value));
        const choice = [...(row.current?.children ?? [])].find(
            (child) =>
                child instanceof HTMLElement &&
                child.dataset.value === (chosen ?? ''),
        );
        const hasChanged = chosen !== undefined || values.length === 0;
        if (
            hasChanged &&
            before.join(',') !== values.join(',') &&
            row.current &&
            choice instanceof HTMLElement
        ) {
            showInRow(row.current, choice);
        }
    }, [active, row]);
}

const CHOICE =
    "relative inline-flex h-size-44-48 flex-none items-center rounded-pill px-[15px] text-[16px] font-bold whitespace-nowrap transition-colors before:absolute before:inset-0 before:-z-2 before:rounded-[inherit] before:bg-(--list-field) before:transition-colors before:content-[''] focus-visible:rounded-pill aria-current:text-white aria-disabled:cursor-default aria-disabled:opacity-45 desktop:px-5 desktop:text-[18px] [&[href]:hover]:before:bg-(--list-field-hover)";

const DARK_GROUND =
    'before:bg-primary-950 [&[href]:hover]:before:bg-primary-950';

const GLIDING_GROUND =
    'supports-[anchor-scope:--choice]:[anchor-name:--choice] supports-[anchor-scope:--choice]:before:bg-(--list-field) supports-[anchor-scope:--choice]:[&[href]:hover]:before:bg-(--list-field-hover)';

const MARKER =
    'absolute top-[anchor(top)] left-[anchor(left)] -z-1 hidden h-[anchor-size(height)] w-[anchor-size(width)] rounded-pill bg-primary-950 transition-[left,top,width] duration-450 ease-soft [position-anchor:--choice] supports-[anchor-scope:--choice]:block';

function Choices({
    choices,
    search,
    word,
}: {
    readonly choices: ListChoices;
    readonly search?: ListSearch | undefined;
    readonly word: string;
}) {
    const { asked, move, openResults } = useList();
    const row = useRef<HTMLDivElement>(null);
    const { items, label, look, parameter } = choices;
    const active = askedValue(asked, parameter) ?? activeValue(choices);
    const activeOnes = valuesOf(active);
    const isGliding = activeOnes.length < 2;
    useChosenInView(row, active);

    const choose = ({ url }: ListChoice) => {
        if (choices.opensResults) {
            openResults(url);
            return;
        }
        move(
            search ? withValue(url, search.parameter, word.trim()) : url,
            ListStep.New,
        );
    };

    return (
        <>
            <input
                disabled={active === ''}
                name={parameter}
                type="hidden"
                value={active}
            />
            <div
                aria-label={label}
                className={cn(
                    'relative isolate -mx-gutter no-scrollbar flex scroll-px-gutter gap-1.5 overflow-x-auto overscroll-x-contain px-gutter py-1.5 [anchor-scope:--choice] desktop:mx-0 desktop:flex-[1_1_420px] desktop:flex-wrap desktop:gap-2 desktop:overflow-visible desktop:px-0 desktop:py-1',
                    look?.row,
                )}
                onFocus={({ target }) => {
                    if (target.matches(':focus-visible')) {
                        target.scrollIntoView({
                            block: 'nearest',
                            inline: 'nearest',
                        });
                    }
                }}
                ref={row}
                role="group"
            >
                {items.map((choice) => {
                    const { count, isAvailable, picture, url, value } = choice;
                    const isActive =
                        value === ''
                            ? activeOnes.length === 0
                            : activeOnes.includes(value);
                    const shared: Pick<
                        ComponentProps<'a'>,
                        'aria-current' | 'children' | 'className'
                    > = {
                        'aria-current': isActive || undefined,
                        className: cn(
                            CHOICE,
                            isActive && DARK_GROUND,
                            isActive && isGliding && GLIDING_GROUND,
                            look?.choice,
                        ),
                        children: (
                            <>
                                {picture}
                                {unbroken(choice.label)}
                                {count !== undefined && (
                                    <span className="ms-2 tabular-nums">
                                        {count}
                                    </span>
                                )}
                            </>
                        ),
                    };
                    return isAvailable ? (
                        <Link
                            {...shared}
                            data-drawing-area={picture ? '' : undefined}
                            data-slot="list-choice"
                            data-value={value}
                            href={url}
                            key={value}
                            onNavigate={(event) => {
                                event.preventDefault();
                                choose(choice);
                            }}
                            prefetch={false}
                            scroll={false}
                        />
                    ) : (
                        <span
                            {...shared}
                            aria-disabled
                            data-slot="list-choice"
                            data-value={value}
                            key={value}
                            role="link"
                        />
                    );
                })}
                {isGliding && <span aria-hidden className={MARKER} />}
            </div>
        </>
    );
}

export function ListBar({
    choices,
    className,
    fields = {},
    search,
    url,
}: ListBarProps) {
    const t = useTranslations();
    const { asked, move, setTyping } = useList();
    const form = useRef<HTMLFormElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const typing = useRef(0);
    const shown = search
        ? (askedValue(asked, search.parameter) ?? search.value)
        : '';
    const [known, setKnown] = useState(shown);
    const [word, setWord] = useState(shown);
    if (known !== shown) {
        setKnown(shown);
        if (word.trim() === known) {
            setWord(shown);
        }
    }

    const send = () => {
        window.clearTimeout(typing.current);
        setTyping(false);
        if (!form.current || !search) {
            return;
        }
        const address = new URL(form.current.action);
        for (const [name, value] of new FormData(form.current)) {
            if (typeof value === 'string' && value.trim() !== '') {
                address.searchParams.set(name, value.trim());
            }
        }
        const isFirst =
            shown === '' && address.searchParams.has(search.parameter);
        move(address.href, isFirst ? ListStep.New : ListStep.Same);
    };

    const type = (value: string) => {
        setWord(value);
        setTyping(true);
        window.clearTimeout(typing.current);
        typing.current = window.setTimeout(send, TYPING_PAUSE);
    };

    useEffect(() => () => window.clearTimeout(typing.current), []);

    return (
        <form
            action={url}
            className={cn(
                'grid grid-cols-[minmax(0,1fr)] items-start gap-[9px] desktop:flex desktop:flex-wrap desktop:gap-x-6 desktop:gap-y-3.5',
                FIELD_COLORS,
                className,
            )}
            method="get"
            onSubmit={(event) => {
                event.preventDefault();
                send();
                input.current?.blur();
            }}
            ref={form}
            role={search && 'search'}
        >
            {Object.entries(fields).map(([name, value]) => (
                <input key={name} name={name} type="hidden" value={value} />
            ))}
            {search && (
                <InputGroup className={FIELD}>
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
                        aria-label={search.placeholder}
                        autoComplete="off"
                        className="px-0 text-16-18 leading-tight font-semibold text-ellipsis large-text:text-[min(18px,6vw)] [&::-webkit-search-cancel-button]:hidden"
                        enterKeyHint="search"
                        name={search.parameter}
                        onChange={({ target }) => type(target.value)}
                        placeholder={search.placeholder}
                        ref={input}
                        type="search"
                        value={word}
                    />
                    {word !== '' && (
                        <InputGroupAddon
                            align="inline-end"
                            className="p-0 has-[>button]:pe-0 noscript:hidden"
                        >
                            <InputGroupButton
                                aria-label={t('common.clearSearch')}
                                className={FIELD_BUTTON}
                                onClick={() => {
                                    if (input.current) {
                                        input.current.value = '';
                                        input.current.focus({
                                            preventScroll: true,
                                        });
                                    }
                                    setWord('');
                                    send();
                                }}
                                size="icon-xs"
                            >
                                <X />
                            </InputGroupButton>
                        </InputGroupAddon>
                    )}
                </InputGroup>
            )}
            {choices && (
                <Choices choices={choices} search={search} word={word} />
            )}
        </form>
    );
}
