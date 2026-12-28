'use client';

import { type ComponentProps, type ReactNode, useRef } from 'react';

import { enterFoldContent } from '~/components/motion/fold-content';
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import { cn } from '~/lib/utils';

export function FoldCards({
    className,
    ...props
}: Omit<ComponentProps<typeof Accordion>, 'multiple' | 'onValueChange'>) {
    const list = useRef<HTMLDivElement>(null);
    const open = useRef<readonly string[]>([]);

    const enterOpened = (values: readonly string[]): void => {
        const opened = new Set(
            values.filter((value) => !open.current.includes(value)),
        );
        open.current = values;
        for (const fold of list.current?.querySelectorAll<HTMLElement>(
            '[data-fold]',
        ) ?? []) {
            if (opened.has(fold.dataset.fold ?? '')) {
                enterFoldContent(fold);
            }
        }
    };

    return (
        <Accordion
            className={cn('gap-space-9-10 border-t-0', className)}
            multiple
            onValueChange={enterOpened}
            ref={list}
            {...props}
        />
    );
}

export interface FoldCardProps extends Omit<
    ComponentProps<typeof AccordionItem>,
    'children' | 'value'
> {
    readonly children: ReactNode;
    readonly contentClassName?: string;
    readonly name: string;
    readonly note?: string;
    readonly value: string;
}

export function FoldCard({
    children,
    className,
    contentClassName,
    name,
    note,
    value,
    ...props
}: FoldCardProps) {
    return (
        <AccordionItem
            className={cn(
                'rounded-[21px] border-b-0 bg-primary-100 desktop:rounded-[28px]',
                className,
            )}
            data-fold={value}
            value={value}
            {...props}
        >
            <AccordionTrigger
                className="mx-0 min-h-14 justify-start gap-space-12-14 px-4 py-2.75 pe-3.5 text-[16px] leading-[1.2] font-extrabold focus-visible:rounded-[21px] desktop:min-h-19 desktop:gap-space-12-14 desktop:px-6.5 desktop:py-3.5 desktop:pe-5.5 desktop:text-[21px] desktop:focus-visible:rounded-[28px] large-text:flex-wrap [&>svg]:size-size-20-22"
                data-fold-words=""
            >
                <span className={cn(note === undefined && 'flex-1')}>
                    {name}
                </span>
                {note !== undefined && (
                    <span className="ms-auto text-[14px] font-medium tracking-normal desktop:text-[16px] large-text:ms-0">
                        {note}
                    </span>
                )}
            </AccordionTrigger>
            <AccordionContent
                className={cn(
                    '@container max-w-none px-4 pb-3.5 text-[15px] leading-normal desktop:px-6.5 desktop:pb-7 desktop:text-[17px]',
                    contentClassName,
                )}
            >
                {children}
            </AccordionContent>
        </AccordionItem>
    );
}
