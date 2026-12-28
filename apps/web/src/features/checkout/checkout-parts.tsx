'use client';

import { useInView } from 'motion/react';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useEffectEvent,
    useRef,
    useState,
} from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { Card, CardContent, CardTitle } from '~/components/ui/card';
import { cn } from '~/lib/utils';

import { PART_BEATS } from './beats';
import {
    type CheckoutPart,
    NO_PART,
    partInView,
    type PartMarks,
} from './steps-done';

const ABOVE_READING_LINE = '1000000px 0px -65% 0px';
const PAGE_END = '0px 0px 2px 0px';

interface CheckoutParts {
    readonly changed: PartMarks;
    readonly filled: PartMarks;
    readonly inView: CheckoutPart;
    readonly markChanged: (part: CheckoutPart) => void;
    readonly markReached: (part: CheckoutPart, isReached: boolean) => void;
    readonly showFilled: (filled: PartMarks) => void;
}

const CheckoutPartsContext = createContext<CheckoutParts | null>(null);

export function useCheckoutParts(): CheckoutParts {
    const parts = useContext(CheckoutPartsContext);

    if (parts === null) {
        throw new Error('useCheckoutParts needs the layout of the checkout.');
    }

    return parts;
}

export function CheckoutPartsProvider({
    children,
}: {
    readonly children: ReactNode;
}) {
    const end = useRef<HTMLDivElement>(null);
    const isAtPageEnd = useInView(end, { margin: PAGE_END });
    const [changed, setChanged] = useState(NO_PART);
    const [filled, showFilled] = useState(NO_PART);
    const [reached, setReached] = useState(NO_PART);

    return (
        <CheckoutPartsContext
            value={{
                changed,
                filled,
                inView: partInView(reached, isAtPageEnd),
                markChanged: (part) =>
                    setChanged((before) => ({ ...before, [part]: true })),
                markReached: (part, isReached) =>
                    setReached((before) => ({
                        ...before,
                        [part]: isReached,
                    })),
                showFilled,
            }}
        >
            {children}
            <div ref={end} />
        </CheckoutPartsContext>
    );
}

export function CheckoutSection({
    children,
    className,
    part,
    title,
}: {
    readonly children: ReactNode;
    readonly className?: string | undefined;
    readonly part: CheckoutPart;
    readonly title: string;
}) {
    const section = useRef<HTMLElement>(null);
    const isReached = useInView(section, { margin: ABOVE_READING_LINE });
    const { markChanged, markReached } = useCheckoutParts();
    const tellReached = useEffectEvent(markReached);

    useEffect(() => {
        tellReached(part, isReached);
    }, [isReached, part]);

    return (
        <section
            aria-labelledby={`${part}-titel`}
            className={cn(
                'min-w-0 scroll-mt-21 desktop:scroll-mt-28',
                className,
            )}
            data-checkout-part={part}
            id={part}
            onChange={() => markChanged(part)}
            ref={section}
        >
            <Enter
                beat={PART_BEATS[part]}
                className="gap-4 desktop:gap-6"
                effect={EntranceEffect.Card}
                render={<Card />}
            >
                <CardTitle className="text-[24px] leading-none desktop:text-[34px]">
                    <h2 id={`${part}-titel`}>{title}</h2>
                </CardTitle>
                <CardContent>{children}</CardContent>
            </Enter>
        </section>
    );
}
