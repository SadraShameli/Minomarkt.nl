"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cn } from "~/lib/utils"

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn(
        "flex gap-space-24 data-horizontal:flex-col",
        className
      )}
      {...props}
    />
  )
}

function TabsList({
  children,
  className,
  ...props
}: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "relative isolate grid w-full max-w-[620px] auto-cols-fr gap-1 rounded-corner-30 bg-primary-100 p-[5px] in-data-[tone]:bg-white in-data-[tone=white]:bg-primary-100 data-horizontal:grid-flow-col data-vertical:w-fit",
        className
      )}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        renderBeforeHydration
        className="absolute top-0 left-0 -z-1 h-(--active-tab-height) w-(--active-tab-width) translate-x-(--active-tab-left) translate-y-(--active-tab-top) rounded-pill bg-primary-950 transition-[height,translate,width] duration-400 ease-soft motion-reduce:transition-none"
      />
    </TabsPrimitive.List>
  )
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "flex min-h-size-50 items-center justify-center gap-space-10 rounded-pill px-space-14 text-[clamp(15px,4vw,16px)] leading-tight font-bold tracking-[-0.01em] transition-colors duration-300 select-none hover:bg-primary-200 focus-visible:rounded-pill data-active:text-white data-active:hover:bg-transparent noscript:data-active:bg-primary-950 data-disabled:cursor-default data-disabled:opacity-45 desktop:text-[18px] [&_svg]:size-size-22 [&_svg]:flex-none",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("min-w-0 flex-1", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
