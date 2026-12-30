import { amountText } from '@minomarkt/shared/amounts';
import { useLocale } from 'next-intl';

import type { MotionStyle } from '~/components/motion/timing';
import { OldPrice } from '~/features/menu/dish-price';
import { cn } from '~/lib/utils';

const DIGIT = /^\d$/;

function stepsBetween(from: string, to: string): string[] {
    const step = Number(from) > Number(to) ? -1 : 1;
    const count = Math.abs(Number(from) - Number(to));
    return Array.from({ length: count }, (_, place) =>
        String(Number(from) + place * step),
    );
}

function RollingDigit({
    before,
    digit,
    order,
}: {
    readonly before: string | undefined;
    readonly digit: string;
    readonly order: number;
}) {
    if (
        before === undefined ||
        before === digit ||
        !DIGIT.test(before) ||
        !DIGIT.test(digit)
    ) {
        return digit;
    }
    const passed = stepsBetween(before, digit);
    const style: MotionStyle = {
        '--digit-order': String(order),
        '--roll-steps': String(passed.length),
    };
    return (
        <span className="relative inline-block h-[1lh] overflow-clip align-bottom">
            <span
                className="relative block motion-safe:in-data-[rolls=now]:animate-roll-digit in-data-[rolls=entering]:in-entering:animate-roll-digit"
                style={style}
            >
                <span className="absolute inset-x-0 bottom-full flex flex-col text-center">
                    {passed.map((one) => (
                        <span key={one}>{one}</span>
                    ))}
                </span>
                {digit}
            </span>
        </span>
    );
}

export function RollingPrice({
    className,
    priceCents,
    rolls,
    wasCents,
}: {
    readonly className?: string;
    readonly priceCents: number;
    readonly rolls: 'entering' | 'now';
    readonly wasCents: number | null;
}) {
    const locale = useLocale();
    const text = amountText(priceCents, { locale });
    const before = wasCents === null ? text : amountText(wasCents, { locale });
    const shift = before.length - text.length;

    return (
        <p
            className={cn(
                'flex flex-wrap items-baseline gap-x-[0.28em] leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums',
                className,
            )}
            data-rolls={rolls}
        >
            <span className="sr-only">{text}</span>
            <span aria-hidden className="whitespace-nowrap" dir="ltr">
                {Array.from(text, (digit, place) => (
                    <RollingDigit
                        before={before[place + shift]}
                        digit={digit}
                        key={place}
                        order={place}
                    />
                ))}
            </span>
            <OldPrice cents={wasCents} className="text-[0.5em] opacity-80" />
        </p>
    );
}
