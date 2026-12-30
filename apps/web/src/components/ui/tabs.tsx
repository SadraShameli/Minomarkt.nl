'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';

import { cn } from '~/lib/utils';

function Tabs({
    className,
    orientation = 'horizontal',
    ...props
}: TabsPrimitive.Root.Props) {
    return (
        <TabsPrimitive.Root
            data-slot="tabs"
            data-orientation={orientation}
            orientation={orientation}
            className={cn('group/tabs', className)}
            {...props}
        />
    );
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
    return (
        <TabsPrimitive.List
            data-slot="tabs-list"
            className={cn('group/tabs-list relative isolate flex', className)}
            {...props}
        />
    );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
    return (
        <TabsPrimitive.Tab
            data-slot="tabs-trigger"
            className={cn(
                'relative inline-flex h-size-44-52 items-center justify-center rounded-pill bg-primary-50 px-space-16-20 text-16-18 leading-none font-bold whitespace-nowrap text-primary-950 transition-[background-color,color] duration-250 select-none not-data-active:hover:bg-white large-text:h-auto large-text:min-h-size-44-52 large-text:whitespace-normal data-active:z-1 data-active:text-white',
                className,
            )}
            {...props}
        />
    );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
    return (
        <TabsPrimitive.Panel
            data-slot="tabs-content"
            className={className}
            {...props}
        />
    );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
