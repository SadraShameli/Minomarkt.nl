'use client';

import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion';

import { Icon, IconName } from '~/components/icons';
import { useFoldingPanel } from '~/components/ui/collapsible';
import { holdPlace } from '~/lib/hold-place';
import { cn } from '~/lib/utils';

const HOLD_DURATION = 450;

function Accordion({ className, ...props }: AccordionPrimitive.Root.Props) {
    return (
        <AccordionPrimitive.Root
            data-slot="accordion"
            className={cn(
                'flex w-full flex-col border-t-2 border-(--questions-line,var(--color-primary-200))',
                className,
            )}
            {...props}
        />
    );
}

function AccordionItem({ className, ...props }: AccordionPrimitive.Item.Props) {
    return (
        <AccordionPrimitive.Item
            data-slot="accordion-item"
            className={cn(
                'border-b-2 border-(--questions-line,var(--color-primary-200))',
                className,
            )}
            {...props}
        />
    );
}

function AccordionTrigger({
    className,
    children,
    onClick,
    ...props
}: AccordionPrimitive.Trigger.Props) {
    return (
        <AccordionPrimitive.Header className="flex">
            <AccordionPrimitive.Trigger
                data-slot="accordion-trigger"
                className={cn(
                    'group/accordion-trigger -mx-space-12-14 flex flex-1 items-center justify-between gap-3.5 px-3 py-4 text-left text-[18px] leading-[1.15] font-bold tracking-[-0.01em] text-balance focus-visible:rounded-corner-17-20 focus-visible:-outline-offset-7 aria-disabled:cursor-default aria-disabled:opacity-45 desktop:gap-6 desktop:px-3.5 desktop:py-6 desktop:text-[24px] [&>svg]:size-size-22-24 [&>svg]:flex-none [&>svg]:transition-[rotate] [&>svg]:duration-350 [&>svg]:ease-soft aria-expanded:[&>svg]:rotate-180 motion-reduce:[&>svg]:transition-none noscript:[&>svg]:hidden',
                    className,
                )}
                onClick={(event) => {
                    const trigger = event.currentTarget;
                    const group = trigger.closest('[data-slot=accordion]');
                    if (group) {
                        holdPlace(trigger, {
                            duration: HOLD_DURATION,
                            within: group,
                        });
                    }
                    onClick?.(event);
                }}
                {...props}
            >
                {children}
                <Icon name={IconName.Chevron} />
            </AccordionPrimitive.Trigger>
        </AccordionPrimitive.Header>
    );
}

function AccordionContent({
    className,
    children,
    ...props
}: AccordionPrimitive.Panel.Props) {
    const { foldClassName, panelProps } = useFoldingPanel();

    return (
        <AccordionPrimitive.Panel
            data-slot="accordion-content"
            className={cn('h-(--accordion-panel-height)', foldClassName)}
            {...panelProps}
            {...props}
        >
            <div
                className={cn(
                    'max-w-[38em] pb-[18px] text-pretty desktop:pr-12 desktop:pb-7 [&_a:not([class])]:link-line-always [&_a:not([class])]:font-bold [&_p+p]:mt-space-9-10',
                    className,
                )}
            >
                {children}
            </div>
        </AccordionPrimitive.Panel>
    );
}

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
