import type { OrderView } from '@minomarkt/shared/shapes/order';

import type { MotionStyle } from '~/components/motion/timing';

const LINES = 2;
const LONGEST_LINE = 60;
const UNLIMITED = 9999;
const PAIR = 2;

export interface OrderTitleVariant {
    readonly fitsFrom: number;
    readonly fitsUntil: number;
    readonly text: string;
}

export interface OrderTitleText {
    readonly full: string;
    readonly variants: readonly OrderTitleVariant[];
}

function lengthOf(text: string): number {
    return Array.from(text).length;
}

function enumerate(names: readonly string[]): string {
    const last = names.at(-1) ?? '';
    return names.length > 1
        ? `${names.slice(0, -1).join(', ')} en ${last}`
        : last;
}

function lineCount(words: readonly number[], length: number): number {
    let lines = 1;
    let used = 0;
    for (const word of words) {
        const needed = used === 0 ? word : used + 1 + word;
        const fits = needed <= length;
        lines += fits ? 0 : 1;
        used = fits ? needed : word;
    }
    return lines;
}

function shortestLine(text: string): number {
    const words = text.split(' ').map(lengthOf);
    let length = Math.max(...words, Math.floor(lengthOf(text) / LINES));
    while (lineCount(words, length) > LINES) {
        length += 1;
    }
    return length;
}

export function titleOfNames(names: readonly string[]): OrderTitleText {
    const full = enumerate(names);
    const fewest = names.length === PAIR ? PAIR : 1;
    const variants: OrderTitleVariant[] = [];
    let fitsUntil = UNLIMITED;
    for (let shown = names.length; shown >= fewest; shown -= 1) {
        const text =
            shown === names.length
                ? full
                : `${names.slice(0, shown).join(', ')} en nog ${names.length - shown}`;
        const fitsFrom = shown === fewest ? 0 : shortestLine(text);
        if (fitsFrom >= fitsUntil || fitsFrom > LONGEST_LINE) {
            continue;
        }
        variants.push({ fitsFrom, fitsUntil, text });
        fitsUntil = fitsFrom;
    }
    return { full, variants };
}

export function titleOfOrder({
    lines,
    number,
}: Pick<OrderView, 'lines' | 'number'>): OrderTitleText {
    const names = [...new Set(lines.map(({ name }) => name).filter(Boolean))];
    return titleOfNames(names.length === 0 ? [`Bestelling #${number}`] : names);
}

function roomStyle({ fitsFrom, fitsUntil }: OrderTitleVariant): MotionStyle {
    return {
        '--fits-from': String(fitsFrom),
        '--fits-until': String(fitsUntil),
    };
}

const VARIANT = [
    '[--line-room:calc(100cqi-var(--fits-from)*0.48em)]',
    '[--line-spare:calc(var(--fits-until)*0.48em-100cqi)]',
    '[--height:min(max(0px,var(--line-room)*999+1px),max(0px,var(--line-spare)*999),2.4em)]',
    '[--tail:min(0.16em,var(--height))]',
    '-mb-(--tail) line-clamp-2 max-h-(--height) pb-(--tail) text-balance',
].join(' ');

export function OrderTitle({ title }: { readonly title: OrderTitleText }) {
    return (
        <>
            <span className="sr-only">{title.full}</span>
            <span aria-hidden className="@container block">
                {title.variants.map((variant) => (
                    <span
                        className={VARIANT}
                        key={variant.text}
                        style={roomStyle(variant)}
                    >
                        <span className="link-line link-line-strong">
                            {variant.text}
                        </span>
                    </span>
                ))}
            </span>
        </>
    );
}
