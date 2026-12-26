import { DishLabel } from '@minomarkt/shared/values/catalogue';
import type { ReactNode } from 'react';

import { Icon, IconName } from '~/components/icons';
import { Badge } from '~/components/ui/badge';
import { cn } from '~/lib/utils';

export const LabelPlace = {
    OrderPage: 'order-page',
    Row: 'row',
} as const;

export type LabelPlace = (typeof LabelPlace)[keyof typeof LabelPlace];

interface PhotoLabelsProps {
    readonly hasConflict: boolean;
    readonly labels: readonly DishLabel[];
    readonly place: LabelPlace;
}

interface ShownLabel {
    readonly icon: ReactNode;
    readonly key: string;
    readonly isAllergy: boolean;
    readonly spoken?: string;
    readonly text: string;
}

interface LabelPosition {
    readonly followsAllergy: boolean;
    readonly index: number;
    readonly isAllergy: boolean;
    readonly total: number;
}

interface LabelClasses {
    readonly label: string;
    readonly text: string;
}

function Leaf() {
    return (
        <svg aria-hidden viewBox="0 0 512 512">
            <path
                d="M106 348.8A323 323 0 0 1 291.8 91.5 276 276 0 0 0 199.9 0a291.4 291.4 0 0 0-86 463c-9.4-37-12.2-75.7-7.9-114.2"
                fill="currentColor"
            />
            <path
                d="M439.5 93.3a291.4 291.4 0 0 0-276.2 416.1l6.3.9a277.7 277.7 0 0 0 269.9-417M291 345.3c-48.6 75.2-93.8 132.4-101 127.7s26.5-69.3 75-144.5c48.7-75.2 93.8-132.4 101-127.8 7 4.6-26.5 69.3-75.1 144.5"
                fill="currentColor"
            />
        </svg>
    );
}

function Flame() {
    return (
        <svg aria-hidden viewBox="0 0 24 24">
            <path
                d="M12 23a7.5 7.5 0 0 1-5.138-12.963C8.204 8.774 11.5 6.5 11 1.5c6 4 9 8 3 14 1 0 2.5 0 5-2.47.27.773.5 1.604.5 2.47A7.5 7.5 0 0 1 12 23"
                fill="currentColor"
            />
        </svg>
    );
}

export const LABELS: Readonly<
    Record<DishLabel, { readonly icon: ReactNode; readonly text: string }>
> = {
    [DishLabel.Spicy]: { icon: <Flame />, text: 'Pittig' },
    [DishLabel.Vegetarian]: { icon: <Leaf />, text: 'Vegetarisch' },
};

const ROW_WITHIN = {
    afterAllergy: {
        label: 'desktop:@max-[246px]:w-size-30 desktop:@max-[246px]:justify-center desktop:@max-[246px]:p-0',
        text: 'desktop:@max-[246px]:sr-only',
    },
    ofThree: {
        label: 'desktop:@max-[331px]:w-size-30 desktop:@max-[331px]:justify-center desktop:@max-[331px]:p-0',
        text: 'desktop:@max-[331px]:sr-only',
    },
    second: {
        label: 'desktop:@max-[226px]:w-size-30 desktop:@max-[226px]:justify-center desktop:@max-[226px]:p-0',
        text: 'desktop:@max-[226px]:sr-only',
    },
} as const;

const ORDER_PAGE_WITHIN = {
    afterAllergy: {
        label: 'min-[1001px]:@max-[246px]:w-size-30 min-[1001px]:@max-[246px]:justify-center min-[1001px]:@max-[246px]:p-0',
        text: 'min-[1001px]:@max-[246px]:sr-only',
    },
    ofThree: {
        label: 'min-[1001px]:@max-[331px]:w-size-30 min-[1001px]:@max-[331px]:justify-center min-[1001px]:@max-[331px]:p-0',
        text: 'min-[1001px]:@max-[331px]:sr-only',
    },
    second: {
        label: 'min-[1001px]:@max-[226px]:w-size-30 min-[1001px]:@max-[226px]:justify-center min-[1001px]:@max-[226px]:p-0',
        text: 'min-[1001px]:@max-[226px]:sr-only',
    },
} as const;

const STACKED_WITHIN = {
    later: {
        label: 'max-[1001px]:@max-[270px]:w-size-28 max-[1001px]:@max-[270px]:justify-center max-[1001px]:@max-[270px]:p-0 max-[1001px]:@min-[200px]:@max-[270px]:w-size-32',
        text: 'max-[1001px]:@max-[270px]:sr-only',
    },
    followed: {
        label: 'max-[1001px]:@max-[171px]:w-size-28 max-[1001px]:@max-[171px]:justify-center max-[1001px]:@max-[171px]:p-0',
        text: 'max-[1001px]:@max-[171px]:sr-only',
    },
    last: {
        label: 'max-[1001px]:@max-[131px]:w-size-28 max-[1001px]:@max-[131px]:justify-center max-[1001px]:@max-[131px]:p-0',
        text: 'max-[1001px]:@max-[131px]:sr-only',
    },
} as const;

const STACKED_LABEL =
    'max-[1001px]:h-size-28 max-[1001px]:gap-1 max-[1001px]:pr-space-10 max-[1001px]:pl-1.5 max-[1001px]:text-[14px] max-[1001px]:@min-[200px]:h-size-32 max-[1001px]:@min-[200px]:gap-1.25 max-[1001px]:@min-[200px]:pr-space-12 max-[1001px]:@min-[200px]:pl-2 max-[1001px]:@min-[200px]:text-15';

const LIST_CLASSES: Readonly<Record<LabelPlace, string>> = {
    [LabelPlace.OrderPage]:
        'inset-x-2.5 bottom-2.5 gap-1.5 max-[1001px]:@max-[200px]:inset-x-[7px] max-[1001px]:@max-[200px]:bottom-[7px] max-[1001px]:@max-[200px]:gap-1',
    [LabelPlace.Row]:
        'inset-x-1.5 bottom-1.5 gap-1 has-[>:nth-child(3)]:gap-0.5 desktop:inset-x-2.5 desktop:bottom-2.5 desktop:gap-1.5 desktop:has-[>:nth-child(3)]:gap-1.5',
};

function fullWidthClasses(
    { followsAllergy, index, total }: LabelPosition,
    within: typeof ORDER_PAGE_WITHIN | typeof ROW_WITHIN,
): LabelClasses | null {
    if (index === 0) {
        return null;
    }
    if (total > 2) {
        return within.ofThree;
    }
    return followsAllergy ? within.afterAllergy : within.second;
}

function stackedClasses({
    index,
    isAllergy,
    total,
}: LabelPosition): LabelClasses {
    if (index > 0) {
        return STACKED_WITHIN.later;
    }
    const following = total - 1;
    return following > (isAllergy ? 1 : 0)
        ? STACKED_WITHIN.followed
        : STACKED_WITHIN.last;
}

function classesOf(place: LabelPlace, position: LabelPosition): LabelClasses {
    if (place === LabelPlace.Row) {
        const wide = fullWidthClasses(position, ROW_WITHIN);
        return {
            label: cn(
                'max-desktop:justify-center max-desktop:p-0',
                position.total > 2
                    ? 'max-desktop:size-[min(26px,(100cqw-16px)/3)]'
                    : 'max-desktop:size-[26px]',
                wide?.label,
            ),
            text: cn('max-desktop:sr-only', wide?.text),
        };
    }
    const wide = fullWidthClasses(position, ORDER_PAGE_WITHIN);
    const stacked = stackedClasses(position);
    return {
        label: cn(STACKED_LABEL, stacked.label, wide?.label),
        text: cn(stacked.text, wide?.text),
    };
}

export function PhotoLabels({ hasConflict, labels, place }: PhotoLabelsProps) {
    const allergy: ShownLabel = {
        icon: <Icon name={IconName.Alert} />,
        isAllergy: true,
        key: 'allergy',
        spoken: 'Bevat je allergenen',
        text: 'Allergie',
    };
    const shown: ShownLabel[] = [
        ...(hasConflict ? [allergy] : []),
        ...labels.map((label) => ({
            ...LABELS[label],
            isAllergy: false,
            key: label,
        })),
    ];
    if (shown.length === 0) {
        return null;
    }

    return (
        <ul
            className={cn(
                'pointer-events-none absolute flex',
                LIST_CLASSES[place],
            )}
        >
            {shown.map(({ icon, isAllergy, key, spoken, text }, index) => {
                const classes = classesOf(place, {
                    followsAllergy: hasConflict && index > 0,
                    index,
                    isAllergy,
                    total: shown.length,
                });
                return (
                    <li
                        className={cn(
                            'inline-flex h-size-30 flex-none items-center gap-1.5 rounded-pill bg-white pr-space-11 pl-2 text-15 leading-none font-bold text-primary-950 [&_svg]:size-size-16 [&_svg]:flex-none [&_svg]:text-primary-700',
                            isAllergy &&
                                'bg-primary-950 text-white [&_svg]:size-size-18 [&_svg]:rounded-full [&_svg]:border-[1.6px] [&_svg]:border-current [&_svg]:stroke-3 [&_svg]:text-primary-300',
                            classes.label,
                        )}
                        key={key}
                    >
                        {icon}
                        <span
                            aria-hidden={spoken !== undefined}
                            className={classes.text}
                        >
                            {text}
                        </span>
                        {spoken && <span className="sr-only">{spoken}</span>}
                    </li>
                );
            })}
        </ul>
    );
}

export function DishLabels({
    className,
    labels,
}: {
    readonly className?: string;
    readonly labels: readonly DishLabel[];
}) {
    if (labels.length === 0) {
        return null;
    }

    return (
        <ul className={cn('flex flex-wrap gap-2', className)}>
            {labels.map((label) => (
                <Badge
                    key={label}
                    render={<li />}
                    size="lg"
                    variant="strong"
                >
                    {LABELS[label].icon}
                    {LABELS[label].text}
                </Badge>
            ))}
        </ul>
    );
}
