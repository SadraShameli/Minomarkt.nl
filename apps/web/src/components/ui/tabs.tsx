'use client';

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';

import { cn } from '~/lib/utils';

function Tabs(props: TabsPrimitive.Root.Props) {
    return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

function TabsList(props: TabsPrimitive.List.Props) {
    return <TabsPrimitive.List data-slot="tabs-list" {...props} />;
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
    return (
        <TabsPrimitive.Tab
            className={cn(
                'inline-flex h-size-44-52 items-center justify-center rounded-pill bg-primary-50 px-space-16-20 text-16-18 leading-none font-bold whitespace-nowrap transition-[background-color,color] duration-250 hover:bg-white data-active:bg-primary-950 data-active:text-white',
                className,
            )}
            data-slot="tabs-trigger"
            {...props}
        />
    );
}

function TabsContent(props: TabsPrimitive.Panel.Props) {
    return <TabsPrimitive.Panel data-slot="tabs-content" {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
