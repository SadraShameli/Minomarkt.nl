'use client';

import { useTranslations } from 'next-intl';
import { type RefObject, useLayoutEffect, useRef } from 'react';

import type { MotionStyle } from '~/components/motion/timing';
import { ArrowLink } from '~/components/page/arrow-link';
import { PlainLink } from '~/components/page/plain-link';
import { ShortText } from '~/components/page/short-text';
import { Photo } from '~/components/photo/photo';
import {
    ComboboxCollection,
    ComboboxGroup,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
} from '~/components/ui/combobox';
import { Skeleton } from '~/components/ui/skeleton';
import { OldPrice } from '~/features/menu';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import {
    cutOfList,
    type Suggestion,
    type SuggestionGroup,
} from './suggestion-groups';

export const SuggestionLook = { Field: 'field', Panel: 'panel' } as const;
export type SuggestionLook =
    (typeof SuggestionLook)[keyof typeof SuggestionLook];

interface SuggestionPrice {
    readonly from?: string | undefined;
    readonly text: string;
    readonly wasCents?: number | undefined;
}

export type SuggestionPrices = Readonly<Record<string, SuggestionPrice>>;

const WAITING_ROWS = ['w-40', 'w-28', 'w-48', 'w-32'];
const ROW = '[data-slot=combobox-item]';
const TITLE = '[data-slot=combobox-label]';
const ALL_RESULTS = '[data-slot=all-results]';

const LOOKS = {
    field: {
        all: 'sticky -bottom-3 -mx-[11px] -mb-[11px] flex bg-white px-[23px] pt-3 pb-1.5 desktop:-bottom-[19px] desktop:-mx-[18px] desktop:-mb-[18px] desktop:px-[30px] desktop:pt-3.5 desktop:pb-2.5',
        empty: 'px-space-11-12 py-space-12-14 font-semibold',
        excerpt: 'mt-[3px] text-[15px] desktop:text-[16px]',
        group: 'grid grid-cols-1 gap-x-4.5 gap-y-1 not-first:mt-2 @min-[700px]:grid-cols-2',
        name: 'text-[length:max(12px,min(1em,200cqi/(0.55*max(1,var(--letters)))))]',
        photo: 'size-11 rounded-md desktop:size-14 desktop:rounded-lg',
        photoSizes: '(max-width: 50em) 44px, 56px',
        price: 'text-[16px] @max-[440px]:w-min max-md:w-min desktop:text-17-19',
        row: 'min-h-[58px] gap-space-12-14 rounded-corner-19-22 py-[7px] pe-space-12-14 ps-2 text-[16px] leading-[1.2] font-normal desktop:min-h-[70px] desktop:text-[19px] @max-[440px]:gap-2.5 @max-[440px]:pe-2 @max-[440px]:text-[16px] data-highlighted:bg-primary-100',
        title: 'px-space-11-12 pt-2 pb-1 text-16-18 font-bold',
    },
    panel: {
        all: 'sticky -bottom-6 -mx-3.5 -mb-3 bg-primary-200 px-3.5 pt-3.5 pb-3 desktop:-bottom-[45px] desktop:-mb-6 desktop:pb-6',
        empty: 'text-19-21',
        excerpt:
            'text-[15px] leading-[1.3] font-medium desktop:text-[16px] large-text:max-h-none',
        group: 'grid grid-cols-1 gap-x-space-33-40 gap-y-1 not-first:mt-space-20-24 min-[1000px]:grid-cols-2',
        name: 'text-[length:max(12px,min(1em,200cqi/(0.55*max(1,var(--letters)))))]',
        photo: 'size-12 rounded-lg desktop:size-20 desktop:rounded-corner-17-20',
        photoSizes: '(max-width: 50em) 48px, 80px',
        price: 'max-md:w-min large-text:w-auto large-text:text-start',
        row: '-mx-[11px] min-h-0 gap-3 rounded-xl py-[7px] pe-3.5 ps-[11px] text-[16px] leading-[1.1] font-bold desktop:-mx-3.5 desktop:gap-5 desktop:rounded-[34px] desktop:py-3 desktop:pe-6 desktop:ps-3.5 desktop:text-[22px] data-highlighted:bg-primary-950 data-highlighted:text-primary-200 large-text:flex-wrap',
        title: 'mb-1 p-0 text-[16px] font-extrabold tracking-[-0.02em] desktop:text-[26px]',
    },
} as const satisfies Record<SuggestionLook, object>;

function SuggestionName({ suggestion }: { suggestion: Suggestion }) {
    return suggestion.nameParts.map(({ isMarked, text }, index) =>
        isMarked ? (
            <mark
                className="bg-transparent text-inherit underline decoration-2 underline-offset-[0.1em]"
                key={index}
            >
                {unbroken(text)}
            </mark>
        ) : (
            unbroken(text)
        ),
    );
}

function SuggestionRow({
    look,
    onChoose,
    price,
    suggestion,
}: {
    readonly look: SuggestionLook;
    readonly onChoose: (suggestion: Suggestion) => void;
    readonly price: SuggestionPrice | undefined;
    readonly suggestion: Suggestion;
}) {
    const { address, excerpt, name, photo } = suggestion;
    const letters: MotionStyle = { '--letters': String(name.length) };
    const looks = LOOKS[look];

    return (
        <ComboboxItem
            className={cn(
                'not-first:mt-0 data-selected:bg-transparent data-selected:text-inherit',
                looks.row,
            )}
            onClick={() => onChoose(suggestion)}
            render={<PlainLink href={address} />}
            style={letters}
            value={suggestion}
        >
            {photo !== null && (
                <span
                    className={cn(
                        'relative block flex-none overflow-hidden bg-primary-100',
                        looks.photo,
                    )}
                >
                    <Photo
                        boxShape={1}
                        photo={{
                            address: photo,
                            alternativeText: '',
                            id: suggestion.id,
                        }}
                        sizes={looks.photoSizes}
                    />
                </span>
            )}
            <span className="@container block min-w-0 flex-1">
                <span className={cn('block font-bold', looks.name)}>
                    <SuggestionName suggestion={suggestion} />
                </span>
                {excerpt !== '' && (
                    <ShortText
                        className={cn(
                            'line-clamp-1 leading-[1.3] rtl:-mb-[0.16em] rtl:pb-[0.16em]',
                            looks.excerpt,
                        )}
                    >
                        {excerpt}
                    </ShortText>
                )}
            </span>
            {price !== undefined && (
                <b
                    className={cn(
                        'flex-none text-end font-bold tabular-nums',
                        looks.price,
                    )}
                >
                    {price.from}{' '}
                    <OldPrice cents={price.wasCents} className="text-14-15" />{' '}
                    {price.text}
                </b>
            )}
        </ComboboxItem>
    );
}

function WaitingRows({ look }: { readonly look: SuggestionLook }) {
    const looks = LOOKS[look];
    return (
        <div aria-hidden className={looks.group}>
            {WAITING_ROWS.map((width) => (
                <div className={cn('flex items-center', looks.row)} key={width}>
                    <Skeleton className={cn('flex-none', looks.photo)} />
                    <Skeleton className={cn('h-4 max-w-full', width)} />
                </div>
            ))}
        </div>
    );
}

function edgesOf(element: Element) {
    const { bottom, top } = element.getBoundingClientRect();
    return { bottom, top };
}

function keyboardIsOpen(): boolean {
    const view = window.visualViewport;
    return view ? window.innerHeight - view.height * view.scale > 1 : false;
}

function fitWholeRows(scroller: HTMLElement): void {
    scroller.style.removeProperty('--list-cut');
    const { clientHeight, scrollHeight } = scroller;
    if (keyboardIsOpen() || scrollHeight <= clientHeight) {
        return;
    }
    const allResults = scroller.querySelector(ALL_RESULTS);
    const end = Math.min(
        edgesOf(scroller).bottom,
        allResults ? edgesOf(allResults).top : Infinity,
    );
    const cut = cutOfList(
        [...scroller.querySelectorAll(ROW)].map((row) => ({
            ...edgesOf(row),
            roomBelowText: Number.parseFloat(
                getComputedStyle(row).paddingBottom,
            ),
        })),
        [...scroller.querySelectorAll(TITLE)].map(edgesOf),
        end,
    );
    if (cut > 0) {
        scroller.style.setProperty('--list-cut', `${cut}px`);
    }
}

export interface SuggestionListProps {
    readonly emptyText: string | null;
    readonly groups: readonly SuggestionGroup[];
    readonly isWaiting: boolean;
    readonly look: SuggestionLook;
    readonly onChoose: (suggestion: Suggestion) => void;
    readonly prices: SuggestionPrices;
    readonly resultsAddress: string | null;
    readonly scroller?: RefObject<HTMLElement | null> | undefined;
}

export function SuggestionList({
    emptyText,
    groups,
    isWaiting,
    look,
    onChoose,
    prices,
    resultsAddress,
    scroller: scrollerRef,
}: SuggestionListProps) {
    const t = useTranslations('search');
    const ownScroller = useRef<HTMLDivElement>(null);
    const looks = LOOKS[look];

    useLayoutEffect(() => {
        const element = scrollerRef
            ? (scrollerRef.current ?? ownScroller.current)
            : ownScroller.current;
        if (!element) {
            return undefined;
        }
        element.scrollTop = 0;
        const fit = () => fitWholeRows(element);
        fit();
        window.addEventListener('resize', fit);
        window.visualViewport?.addEventListener('resize', fit);
        return () => {
            window.removeEventListener('resize', fit);
            window.visualViewport?.removeEventListener('resize', fit);
        };
    }, [groups, isWaiting, scrollerRef]);

    return (
        <div
            className={cn(
                '@container',
                look === SuggestionLook.Field &&
                    'max-h-[calc(min(560px,var(--available-height))-var(--list-cut,0px))] [scrollbar-width:thin] [scrollbar-color:var(--color-primary-300)_transparent] [scrollbar-gutter:stable_both-edges] overflow-x-hidden overflow-y-auto overscroll-contain p-[11px] desktop:p-[18px]',
            )}
            ref={ownScroller}
        >
            {isWaiting && <WaitingRows look={look} />}
            <ComboboxList
                aria-label={t('suggestions')}
                className={cn(isWaiting && 'hidden')}
            >
                {({ group, items }: SuggestionGroup) => (
                    <ComboboxGroup
                        className={looks.group}
                        items={items}
                        key={group}
                    >
                        <ComboboxLabel
                            className={cn('col-span-full', looks.title)}
                        >
                            {t(`groups.${group}`)}
                        </ComboboxLabel>
                        <ComboboxCollection>
                            {(suggestion: Suggestion) => (
                                <SuggestionRow
                                    key={suggestion.id}
                                    look={look}
                                    onChoose={onChoose}
                                    price={prices[suggestion.id]}
                                    suggestion={suggestion}
                                />
                            )}
                        </ComboboxCollection>
                    </ComboboxGroup>
                )}
            </ComboboxList>
            {!isWaiting && emptyText !== null && (
                <p className={looks.empty}>{emptyText}</p>
            )}
            {!isWaiting && resultsAddress !== null && groups.length > 0 && (
                <div className={looks.all} data-slot="all-results">
                    <ArrowLink
                        link={{
                            title: t('allResults'),
                            url: resultsAddress,
                        }}
                    />
                </div>
            )}
        </div>
    );
}
