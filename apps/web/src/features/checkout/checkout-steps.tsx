'use client';

import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useSelectedLayoutSegments } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { cn } from '~/lib/utils';

import { useCheckoutParts } from './checkout-parts';
import {
    CHECKOUT_STEPS,
    CheckoutPart,
    type PartMarks,
    partsDone,
} from './steps-done';

const PAY_PAGE = 'order-pay';
const DONE_BEFORE_PAYING: PartMarks = {
    [CheckoutPart.Details]: true,
    [CheckoutPart.Pickup]: true,
    [CheckoutPart.Payment]: false,
};

const LONGEST_LANDING_MS = 1500;
const LANDING_MARGIN = 4;
const PAGE_END = 2;
const OWN_MOVES = ['keydown', 'touchmove', 'wheel'] as const;

const MARKER_GLIDE = { duration: 0.45, ease: [0.16, 1, 0.3, 1] } as const;
const AT_ONCE = { duration: 0 } as const;
const MARKER_CORNER = 26;

const STEP =
    'relative flex h-touch items-center rounded-pill px-[clamp(7px,2.4vw,12px)] text-[clamp(14px,3.75vw,15px)] font-bold transition-[background-color,color] max-[359px]:px-1.5 max-[359px]:text-[min(14px,5.4vw)] max-[359px]:tracking-[-0.03em] desktop:h-13 desktop:pe-5 desktop:ps-10.5 desktop:text-[19px]';

const RING =
    'desktop:before:absolute desktop:before:top-[19px] desktop:before:start-[17px] desktop:before:size-3.5 desktop:before:rounded-pill desktop:before:border-2 desktop:before:border-current desktop:before:transition-opacity';

function hasLanded(part: CheckoutPart): boolean {
    const element = document.getElementById(part);
    if (element === null) {
        return false;
    }
    const distance =
        element.getBoundingClientRect().top -
        Number.parseFloat(getComputedStyle(element).scrollMarginTop);
    const isAtPageEnd =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - PAGE_END;
    return (
        Math.abs(distance) <= LANDING_MARGIN || (isAtPageEnd && distance > 0)
    );
}

function useChosenPart() {
    const [chosen, setChosen] = useState<CheckoutPart | null>(null);

    useEffect(() => {
        if (chosen === null) {
            return undefined;
        }
        let isLanding = true;
        const forget = () => setChosen(null);
        const land = () => {
            isLanding = false;
            if (!hasLanded(chosen)) {
                forget();
            }
        };
        const move = () => {
            if (!isLanding) {
                forget();
            }
        };
        const left = new AbortController();
        const options = { passive: true, signal: left.signal };
        const timer = window.setTimeout(land, LONGEST_LANDING_MS);
        window.addEventListener('scrollend', land, options);
        window.addEventListener('scroll', move, options);
        for (const ownMove of OWN_MOVES) {
            window.addEventListener(ownMove, forget, options);
        }
        return () => {
            window.clearTimeout(timer);
            left.abort();
        };
    }, [chosen]);

    return { choose: setChosen, chosen };
}

function useSeenParts(current: CheckoutPart, changed: PartMarks): PartMarks {
    const [passed, setPassed] = useState({ changed, current });
    if (passed.current !== current) {
        setPassed({
            changed: { ...passed.changed, [passed.current]: true },
            current,
        });
    }
    const isSeen = (part: CheckoutPart) =>
        passed.changed[part] || changed[part];

    return {
        [CheckoutPart.Details]: isSeen(CheckoutPart.Details),
        [CheckoutPart.Pickup]: isSeen(CheckoutPart.Pickup),
        [CheckoutPart.Payment]: isSeen(CheckoutPart.Payment),
    };
}

export function CheckoutSteps() {
    const t = useTranslations('checkout');
    const isPaying = useSelectedLayoutSegments().includes(PAY_PAGE);
    const { changed, filled, inView } = useCheckoutParts();
    const { choose, chosen } = useChosenPart();
    const isStill = useReducedMotion();
    const current = isPaying ? CheckoutPart.Payment : (chosen ?? inView);
    const seen = useSeenParts(current, changed);
    const done = isPaying ? DONE_BEFORE_PAYING : partsDone(filled, seen);

    return (
        <motion.nav
            aria-label={t('steps.label')}
            className="relative isolate flex desktop:gap-1 large-text:flex-wrap large-text:justify-end [body:not(:has([data-checkout-part]))_&]:hidden"
            layoutRoot
        >
            {CHECKOUT_STEPS.map(({ name, part }) => {
                const isCurrent = part === current;
                const isDone = done[part];
                const step = {
                    'aria-current': isCurrent ? 'step' : undefined,
                    className: cn(
                        STEP,
                        RING,
                        isDone && 'desktop:before:opacity-0',
                        isCurrent && 'text-white',
                        !isPaying && !isCurrent && 'hover:bg-primary-100',
                    ),
                } as const;
                const content = (
                    <>
                        {isCurrent && (
                            <motion.span
                                aria-hidden
                                className="absolute inset-0 -z-10 bg-primary-950"
                                layoutId="checkout-step"
                                style={{ borderRadius: MARKER_CORNER }}
                                transition={isStill ? AT_ONCE : MARKER_GLIDE}
                            />
                        )}
                        <span
                            aria-hidden
                            className={cn(
                                'absolute start-[calc(50%-6px)] top-0.5 grid size-3 place-items-center rounded-pill bg-primary-700 text-white transition-[opacity,scale] ease-soft desktop:start-3.5 desktop:top-4 desktop:size-5 desktop:bg-transparent desktop:text-inherit [&>svg]:size-[9px] [&>svg]:[stroke-width:3.6] desktop:[&>svg]:size-5 desktop:[&>svg]:[stroke-width:2.8]',
                                !isDone && 'scale-40 opacity-0',
                            )}
                        >
                            <Check />
                        </span>
                        {t(name)}
                        {isDone && (
                            <span className="sr-only">
                                {t('steps.filled')}
                            </span>
                        )}
                    </>
                );
                return isPaying ? (
                    <span key={part} {...step}>
                        {content}
                    </span>
                ) : (
                    <a
                        href={`#${part}`}
                        key={part}
                        onClick={() => choose(part)}
                        {...step}
                    >
                        {content}
                    </a>
                );
            })}
        </motion.nav>
    );
}
