'use client';

import { Collapsible as CollapsiblePrimitive } from '@base-ui/react/collapsible';
import type * as React from 'react';

import { useInBrowser } from '~/lib/use-in-browser';
import { cn } from '~/lib/utils';

const foldStyle =
    'overflow-clip transition-[height] duration-320 ease-soft data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none noscript:h-auto! print:visible! print:h-auto! print:[content-visibility:visible]!';

function useFoldingPanel() {
    const isHydrated = useInBrowser();

    return {
        foldClassName: cn(
            foldStyle,
            !isHydrated && 'not-noscript:data-closed:hidden',
        ),
        panelProps: {
            hiddenUntilFound: isHydrated,
            keepMounted: true,
            render: ({ hidden, ...props }: React.ComponentProps<'div'>) => (
                <div {...props} hidden={isHydrated && hidden} />
            ),
        },
    };
}

function Collapsible({ ...props }: CollapsiblePrimitive.Root.Props) {
    return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
}

function CollapsibleTrigger({
    className,
    ...props
}: CollapsiblePrimitive.Trigger.Props) {
    return (
        <CollapsiblePrimitive.Trigger
            data-slot="collapsible-trigger"
            className={cn('noscript:hidden', className)}
            {...props}
        />
    );
}

function CollapsibleContent({
    className,
    ...props
}: CollapsiblePrimitive.Panel.Props) {
    const { foldClassName, panelProps } = useFoldingPanel();

    return (
        <CollapsiblePrimitive.Panel
            data-slot="collapsible-content"
            className={cn(
                'h-(--collapsible-panel-height)',
                foldClassName,
                className,
            )}
            {...panelProps}
            {...props}
        />
    );
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent, useFoldingPanel };
