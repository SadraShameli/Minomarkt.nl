'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import { PRINT_KINDS } from './board-state';
import { fileKindName, hintText, useBoardWords } from './board-words';
import { RECEIPT_TARGET } from './fly-to-receipt';
import { ReceiptAction, ReceiptExtra } from './receipt-action';
import { ReceiptLine } from './receipt-line';
import { isForTv } from './screens';
import { ThemeChoice } from './theme-choice';

const BESIDE_QUERY = '(min-width: 1001px)';
const FOOTER = '[data-site-footer]';
const FOOTER_EDGE = '0px 0px -50px 0px';
const TARGET = { [RECEIPT_TARGET]: '' };

const RECEIPT =
    'fixed inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-40 mx-auto w-fit max-w-[calc(100%-24px)] text-16-17 leading-tight text-primary-950 motion-safe:max-[1000px]:transition-[opacity,visibility] motion-safe:max-[1000px]:duration-300 min-[1001px]:pointer-events-auto min-[1001px]:sticky min-[1001px]:inset-x-auto min-[1001px]:top-28 min-[1001px]:bottom-auto min-[1001px]:z-auto min-[1001px]:mx-0 min-[1001px]:w-auto min-[1001px]:max-w-none motion-safe:min-[1001px]:animate-in motion-safe:min-[1001px]:delay-200 motion-safe:min-[1001px]:duration-800 motion-safe:min-[1001px]:ease-soft motion-safe:min-[1001px]:fade-in motion-safe:min-[1001px]:fill-mode-backwards motion-safe:min-[1001px]:slide-in-from-top-10 print:hidden';
const SLOT =
    'relative z-1 hidden h-size-24-26 rounded-pill bg-primary-700 after:absolute after:inset-x-3.5 after:inset-y-[9px] after:rounded-pill after:bg-primary-950 min-[1001px]:block';
const PAPER =
    'grid max-h-[calc(100dvh-120px)] grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)] rounded-corner-26-30 bg-primary-100 py-1.5 pe-2 ps-space-16-20 shadow-[0_18px_40px_color-mix(in_srgb,var(--color-primary-950)_26%,transparent)] min-[1001px]:mx-space-14-16 min-[1001px]:-mt-[13px] min-[1001px]:flex min-[1001px]:max-h-[max(350px,calc(100dvh-160px))] min-[1001px]:flex-col min-[1001px]:rounded-t-none min-[1001px]:rounded-b-corner-23-26 min-[1001px]:bg-primary-200 min-[1001px]:px-space-16-18 min-[1001px]:pt-space-26-32 min-[1001px]:pb-space-16-18';
const LOW_FOLD =
    '[@media(min-width:1001px)_and_(max-height:760px)]:overflow-x-hidden [@media(min-width:1001px)_and_(max-height:760px)]:overflow-y-auto [@media(min-width:1001px)_and_(max-height:760px)]:overscroll-contain [@media(min-width:1001px)_and_(max-height:760px)]:[scrollbar-color:var(--color-primary-500)_transparent] [@media(min-width:1001px)_and_(max-height:760px)]:[scrollbar-width:thin]';
const FOLD =
    'max-[1000px]:col-span-full max-[1000px]:row-start-1 max-[1000px]:min-h-0 max-[1000px]:w-0 max-[1000px]:min-w-full min-[1001px]:flex min-[1001px]:h-auto min-[1001px]:min-h-0 min-[1001px]:flex-col min-[1001px]:overflow-visible min-[1001px]:transition-none';
const DETAILS =
    'flex min-h-0 flex-col max-[1000px]:max-h-[calc(100dvh-210px)] max-[1000px]:overflow-hidden max-[1000px]:pt-space-11-12 max-[1000px]:pe-space-11-12 [@media(min-width:1001px)_and_(max-height:760px)]:flex-none';
const LINES =
    'mt-1 mb-space-11-12 min-h-size-56-64 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-color:var(--color-primary-500)_transparent] [scrollbar-width:thin] [@media(min-width:1001px)_and_(max-height:760px)]:flex-none [@media(min-width:1001px)_and_(max-height:760px)]:overflow-visible';
const PRINT_KIND =
    'gap-1.75 bg-white px-space-14-16 hover:bg-primary-200 min-[1001px]:hover:bg-primary-100 aria-pressed:hover:bg-primary-950 [&>svg]:-me-1.75 [&>svg]:w-0 [&>svg]:opacity-0 [&>svg]:[stroke-width:3] motion-safe:[&>svg]:transition-[margin,opacity,width] aria-pressed:[&>svg]:me-0 aria-pressed:[&>svg]:w-size-16-18 aria-pressed:[&>svg]:opacity-100';

function followBeside(change: () => void): () => void {
    const query = window.matchMedia(BESIDE_QUERY);
    query.addEventListener('change', change);

    return () => query.removeEventListener('change', change);
}

function standsBeside(): boolean {
    return window.matchMedia(BESIDE_QUERY).matches;
}

function isBelowOnServer(): boolean {
    return false;
}

function useFooterInView(): boolean {
    const [isInView, setIsInView] = useState(false);

    useEffect(() => {
        const footer = document.querySelector(FOOTER);
        if (!footer) {
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => setIsInView(entries.at(-1)?.isIntersecting ?? false),
            { rootMargin: FOOTER_EDGE },
        );
        observer.observe(footer);

        return () => observer.disconnect();
    }, []);

    return isInView;
}

function ReceiptTitle({ count }: { readonly count: number }) {
    const t = useTranslations('menuBoard.receipt');

    return (
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-space-9-10 min-[1001px]:contents">
            <strong className="flex-none text-18-20 leading-[1.1] font-extrabold tracking-[-0.02em] min-[1001px]:text-23-26">
                {t('title')}
            </strong>
            <span className="flex-none text-15-16 font-normal whitespace-nowrap">
                {count === 0 ? t('empty') : t('count', { count })}
            </span>
        </span>
    );
}

function PrintKinds() {
    const t = useTranslations('menuBoard.receipt');
    const { actions, printKinds } = useBoard();
    const labelId = useId();

    return (
        <div className="mb-space-11-12 flex flex-none items-center gap-1.5 font-bold">
            <span className="me-auto" id={labelId}>
                {t('formats')}
            </span>
            <ToggleGroup
                aria-labelledby={labelId}
                className="flex-nowrap gap-1.5 desktop:gap-1.5"
                multiple
                onValueChange={(pressed) => {
                    const changed = PRINT_KINDS.find(
                        (kind) =>
                            pressed.includes(kind) !==
                            printKinds.includes(kind),
                    );
                    if (changed) {
                        actions.togglePrintKind(changed);
                    }
                }}
                size="sm"
                value={printKinds}
                variant="ghost"
            >
                {PRINT_KINDS.map((kind) => (
                    <ToggleGroupItem
                        className={PRINT_KIND}
                        key={kind}
                        value={kind}
                    >
                        <Check />
                        {fileKindName(kind)}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </div>
    );
}

export function MenuReceipt() {
    const words = useBoardWords();
    const { board } = useBoard();
    const isBeside = useSyncExternalStore(
        followBeside,
        standsBeside,
        isBelowOnServer,
    );
    const isAway = useFooterInView() && !isBeside;
    const [isOpen, setIsOpen] = useState(false);
    const { chosen, chosenDesigns, designs, screens } = board;
    const isEmpty = chosen.length === 0;
    const hasPages = (isEmpty ? screens : chosen).some(
        ({ design }) => !isForTv(design),
    );
    const showsDetails = isBeside || isOpen;
    const title = <ReceiptTitle count={chosen.length} />;

    return (
        <section
            aria-label={words.t('receipt.title')}
            className={cn(RECEIPT, isAway && 'invisible opacity-0')}
            inert={isAway}
        >
            <span aria-hidden className={SLOT} {...TARGET} />
            <Collapsible
                className={PAPER}
                onOpenChange={setIsOpen}
                open={showsDetails}
            >
                {isBeside ? (
                    <h2 className="mb-space-11-12 flex flex-none items-baseline justify-between gap-space-9-10">
                        {title}
                    </h2>
                ) : (
                    <CollapsibleTrigger
                        className="flex min-h-touch items-center gap-space-9-10 text-start min-[1001px]:hidden"
                        {...TARGET}
                    >
                        {title}
                        <ChevronDown
                            className={cn(
                                'me-space-9-10 size-size-20-22 flex-none rotate-180 motion-safe:transition-[rotate] motion-safe:duration-350',
                                isOpen && 'rotate-0',
                            )}
                        />
                    </CollapsibleTrigger>
                )}
                <CollapsibleContent className={cn(FOLD, LOW_FOLD)}>
                    <div className={DETAILS}>
                        <ThemeChoice className="w-auto" />
                        {isEmpty ? (
                            <p className="mt-space-12-14 mb-space-11-12">
                                {hintText(designs, words)}
                            </p>
                        ) : (
                            <ul className={LINES}>
                                {showsDetails &&
                                    chosenDesigns.map((line) => (
                                        <ReceiptLine
                                            key={line.design.address}
                                            line={line}
                                        />
                                    ))}
                            </ul>
                        )}
                        {hasPages && <PrintKinds />}
                        {!isBeside && (
                            <ReceiptExtra className="mb-1 self-center" />
                        )}
                    </div>
                </CollapsibleContent>
                <ReceiptAction />
            </Collapsible>
        </section>
    );
}
