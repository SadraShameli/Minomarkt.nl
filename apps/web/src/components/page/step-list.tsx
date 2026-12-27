import { useRender } from '@base-ui/react/use-render';
import type { ReactElement } from 'react';

import { type DrawingName, DRAWINGS } from '~/components/drawings';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

export interface Step {
    readonly drawing: DrawingName;
    readonly text: string;
    readonly title: string;
}

export interface StepListProps {
    readonly className?: string;
    readonly item?: ReactElement;
    readonly steps: readonly Step[];
}

const ITEM =
    'grid min-h-[114px] grid-cols-[minmax(0,1fr)_var(--spacing-size-82-96)] content-center gap-x-[11px] gap-y-2 rounded-[24px] bg-white py-4 pr-3.5 pl-[18px] text-primary-950 desktop:@container desktop:flex desktop:min-h-0 desktop:flex-col desktop:gap-2.5 desktop:rounded-[32px] desktop:px-7 desktop:pt-0 desktop:pb-6 desktop:text-[20px] low:gap-1.5 low:px-[22px] low:pb-[18px] low:text-[18px]';

const DRAWING =
    'col-start-2 row-span-2 row-start-1 h-(--step-drawing) self-center justify-self-center desktop:mt-[calc(var(--step-drawing)*-0.36)] desktop:mb-2 desktop:self-start low:mb-1 [&_svg]:h-full [&_svg]:w-auto [&_svg]:drop-shadow-[0_14px_12px] [&_svg]:drop-shadow-primary-950/28';

function StepDrawing({ name }: { readonly name: DrawingName }) {
    const { movement, Picture } = DRAWINGS[name];

    return (
        <div className={DRAWING} data-drawing="">
            {movement === null ? (
                <Picture />
            ) : (
                <MovingDrawing className="h-full" movement={movement}>
                    <Picture />
                </MovingDrawing>
            )}
        </div>
    );
}

function StepItem({
    item,
    step: { drawing, text, title },
}: {
    readonly item: ReactElement;
    readonly step: Step;
}) {
    return useRender({
        defaultTagName: 'li',
        props: {
            children: (
                <>
                    <StepDrawing name={drawing} />
                    <h3 className="col-start-1 text-[23px] leading-none font-extrabold tracking-[-0.02em] desktop:text-[clamp(24px,14.6cqi,34px)] low:text-[clamp(22px,14.6cqi,28px)]">
                        {unbroken(title)}
                    </h3>
                    <p className="col-start-1 min-[1181px]:text-wrap">
                        {unbroken(text)}
                    </p>
                </>
            ),
            className: ITEM,
        },
        render: item,
    });
}

export function StepList({ className, item = <li />, steps }: StepListProps) {
    return (
        <ol
            className={cn(
                'mt-5 mb-[33px] grid grid-cols-[minmax(0,1fr)] gap-[9px] [--step-drawing:72px] desktop:mt-[calc(clamp(20px,3.4svh,44px)+var(--step-drawing)*0.36)] desktop:mb-[clamp(24px,3.5svh,56px)] desktop:grid-cols-3 desktop:gap-5 desktop:[--step-drawing:clamp(84px,12.5svh,132px)] low:mt-10 low:mb-[18px] low:[--step-drawing:76px] lowest:mt-[34px] lowest:mb-3.5 lowest:[--step-drawing:66px]',
                className,
            )}
        >
            {steps.map((step) => (
                <StepItem item={item} key={step.title} step={step} />
            ))}
        </ol>
    );
}
