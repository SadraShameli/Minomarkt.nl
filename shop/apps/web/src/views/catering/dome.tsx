'use client';

import {
    type ReactNode,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { DrawingName, DRAWINGS } from '~/components/drawings';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { cn } from '~/lib/utils';

const Cover = {
    Closed: 'closed',
    Lifting: 'lifting',
    None: 'none',
} as const;

type Cover = (typeof Cover)[keyof typeof Cover];

const DURATION_MS = 1700;
const STEP_MS = 130;
const VIEW_SHARE = 0.35;
const LIFT_START = 0.24;
const SIDE_BY_SIDE = '(width >= 801px)';
const GLIDE = `cubic-bezier(${Easing.Glide.join(', ')})`;
const CORNER = 'round var(--plate-corner)';
const COVERED = `inset(100% 0 0 ${CORNER})`;
const UNCOVERED = `inset(0 ${CORNER})`;

const DISH_APPEARS: Keyframe[] = [
    { clipPath: COVERED },
    { clipPath: COVERED, easing: GLIDE, offset: LIFT_START },
    { clipPath: UNCOVERED },
];

const DOME_LIFTS: Keyframe[] = [
    { transform: 'none' },
    { offset: 0.08, transform: 'rotate(-2.5deg)' },
    { offset: 0.16, transform: 'rotate(2.5deg)' },
    { easing: GLIDE, offset: LIFT_START, opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateY(-33%)' },
];

const { Picture: DomePicture } = DRAWINGS[DrawingName.Dome];

export function UnderDome({
    children,
    className,
    place,
}: {
    readonly children: ReactNode;
    readonly className?: string;
    readonly place: number;
}) {
    const plate = useRef<HTMLDivElement>(null);
    const dish = useRef<HTMLDivElement>(null);
    const dome = useRef<HTMLSpanElement>(null);
    const [cover, setCover] = useState<Cover>(Cover.None);

    useEffect(() => {
        if (!plate.current || hasReducedMotion()) {
            return undefined;
        }
        const view = new IntersectionObserver(
            (entries) => {
                const latest = entries.at(-1);
                if (!latest) {
                    return;
                }
                const { boundingClientRect, intersectionRatio, isIntersecting } =
                    latest;
                if (!isIntersecting && boundingClientRect.top > 0) {
                    setCover(Cover.Closed);
                } else if (intersectionRatio >= VIEW_SHARE) {
                    setCover((before) =>
                        before === Cover.Closed ? Cover.Lifting : before,
                    );
                }
            },
            { threshold: [0, VIEW_SHARE] },
        );
        view.observe(plate.current);
        return () => view.disconnect();
    }, []);

    useLayoutEffect(() => {
        if (cover !== Cover.Lifting || !dish.current || !dome.current) {
            return undefined;
        }
        const timing: KeyframeAnimationOptions = {
            delay: window.matchMedia(SIDE_BY_SIDE).matches
                ? place * STEP_MS
                : 0,
            duration: DURATION_MS,
            fill: 'both',
        };
        const lift = dome.current.animate(DOME_LIFTS, timing);
        const movements = [dish.current.animate(DISH_APPEARS, timing), lift];
        lift.addEventListener('finish', () => setCover(Cover.None));
        return () => {
            for (const movement of movements) {
                movement.cancel();
            }
        };
    }, [cover, place]);

    return (
        <div
            className={cn(
                'relative [--plate-corner:21px] desktop:[--plate-corner:36px]',
                className,
            )}
            ref={plate}
        >
            <div
                className={cn(
                    'relative aspect-square overflow-clip rounded-(--plate-corner)',
                    cover === Cover.Closed &&
                        '[clip-path:inset(100%_0_0_round_var(--plate-corner))]',
                )}
                ref={dish}
            >
                {children}
            </div>
            {cover !== Cover.None && (
                <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 flex items-end justify-center p-[5%] [&>svg]:h-auto [&>svg]:w-full"
                    data-slot="dome"
                    ref={dome}
                >
                    <DomePicture />
                </span>
            )}
        </div>
    );
}
