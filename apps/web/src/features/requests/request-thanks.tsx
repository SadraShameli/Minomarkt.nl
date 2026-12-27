'use client';

import { FormKind } from '@minomarkt/shared/values/requests';
import { Check } from 'lucide-react';
import { type ComponentType, useEffect, useRef } from 'react';

import { Dinner } from '~/components/drawings/dinner';
import type { DrawingProps } from '~/components/drawings/drawing';
import { Envelope } from '~/components/drawings/envelope';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { BareInfo } from '~/components/icons';
import { Enter } from '~/components/motion/enter';
import { cn } from '~/lib/utils';

import { THANKS_TEXTS, WAITING_TEXT } from './texts';

interface RequestThanksProps {
    readonly form: FormKind;
    readonly isWaiting: boolean;
}

interface ThanksDrawing {
    readonly movement: MovementName;
    readonly Picture: ComponentType<DrawingProps>;
}

const THANKS_DRAWINGS: Readonly<Record<FormKind, ThanksDrawing | null>> = {
    [FormKind.Catering]: { movement: MovementName.Dinner, Picture: Dinner },
    [FormKind.Contact]: { movement: MovementName.Envelope, Picture: Envelope },
    [FormKind.Newsletter]: null,
};

export function RequestThanks({ form, isWaiting }: RequestThanksProps) {
    const place = useRef<HTMLDivElement>(null);
    const drawing = THANKS_DRAWINGS[form];
    const { text, title } = THANKS_TEXTS[form];

    useEffect(() => {
        place.current?.focus();
    }, []);

    if (drawing === null) {
        return (
            <div
                className={cn(
                    'flex items-center gap-[11px] rounded-[19px] bg-white py-3 ps-3 pe-3.5 text-start text-balance text-primary-950 outline-none desktop:gap-space-14-16 desktop:rounded-corner-21-24 desktop:py-space-14-16 desktop:ps-space-14-16 desktop:pe-space-18-22',
                    isWaiting && 'inset-ring-2 inset-ring-primary-300',
                )}
                ref={place}
                role="status"
                tabIndex={-1}
            >
                <span
                    className={cn(
                        'grid size-10 shrink-0 place-items-center self-start rounded-pill [&>svg]:size-size-20-22',
                        isWaiting
                            ? 'bg-primary-200 text-primary-950'
                            : 'bg-primary-950 text-white',
                    )}
                >
                    {isWaiting ? <BareInfo /> : <Check />}
                </span>
                <p className="text-[16px] leading-[1.35] font-medium desktop:text-16-18">
                    {isWaiting ? WAITING_TEXT : text}
                </p>
            </div>
        );
    }

    const { movement, Picture } = drawing;

    return (
        <div
            className="flex flex-col items-center py-5 text-center text-balance outline-none desktop:py-12"
            data-drawing-area
            ref={place}
            role="status"
            tabIndex={-1}
        >
            <Enter effect="drawing">
                <MovingDrawing
                    className="mb-space-20-24 [&>svg]:h-[94px] [&>svg]:w-auto desktop:[&>svg]:h-[140px]"
                    movement={movement}
                >
                    <Picture />
                </MovingDrawing>
            </Enter>
            <Enter effect="rise">
                <p className="text-[37px] leading-none font-extrabold tracking-[-0.03em] desktop:text-[60px]">
                    {title}
                </p>
                <p className="mt-space-11-12 text-[16px] leading-[1.4] desktop:text-[20px]">
                    {text}
                </p>
            </Enter>
        </div>
    );
}
