"use client"

import * as React from "react"
import { Command as CommandPrimitive } from "cmdk"
import { cn } from "~/lib/utils"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog"
import { Icon, IconName } from "~/components/icons"

function Command({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        "flex min-h-0 flex-auto flex-col bg-popover text-popover-foreground",
        className
      )}
      {...props}
    />
  )
}

function CommandDialog({
  title = "Zoeken",
  description = "Typ een woord en kies een resultaat.",
  children,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
  title?: string
  description?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Dialog {...props}>
      <DialogContent
        className={cn("p-(--window-pad)", className)}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div
      data-slot="command-input-wrapper"
      className="flex flex-none items-center gap-[11px] border-b-3 border-primary-950 pb-space-12 in-data-[slot=dialog-content]:mr-14 desktop:gap-5 desktop:in-data-[slot=dialog-content]:mr-20 [&>svg]:size-[26px] [&>svg]:flex-none desktop:[&>svg]:size-10"
    >
      <Icon name={IconName.Search} />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          "min-h-11 min-w-0 flex-1 bg-transparent text-[clamp(23px,7.1vw,25px)] leading-tight font-extrabold tracking-[-0.03em] text-ellipsis outline-none placeholder:text-primary-950 disabled:opacity-45 large-text:text-[min(23px,8vw)] desktop:text-[clamp(30px,4.4vw,64px)]",
          className
        )}
        {...props}
      />
    </div>
  )
}

function CommandList({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn(
        "mt-3 min-h-0 scroll-py-6 overflow-x-hidden overflow-y-auto overscroll-contain outline-none desktop:mt-6",
        className
      )}
      {...props}
    />
  )
}

function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn("py-space-24 text-21", className)}
      {...props}
    />
  )
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        "pb-space-24 last:pb-0 **:[[cmdk-group-heading]]:mb-1 **:[[cmdk-group-heading]]:text-[16px] **:[[cmdk-group-heading]]:font-extrabold **:[[cmdk-group-heading]]:tracking-[-0.02em] desktop:**:[[cmdk-group-heading]]:text-[26px]",
        className
      )}
      {...props}
    />
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn("my-space-12 h-0.5 bg-primary-100", className)}
      {...props}
    />
  )
}

function CommandItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        "group/command-item relative flex min-h-12 cursor-pointer items-center gap-3 rounded-[24px] px-3.5 py-[7px] text-[16px] leading-[1.1] font-bold transition-colors duration-250 select-none data-[disabled=true]:cursor-default data-[disabled=true]:opacity-45 data-selected:bg-primary-950 data-selected:text-primary-200 desktop:min-h-16 desktop:gap-5 desktop:rounded-[34px] desktop:px-6 desktop:py-3 desktop:text-[22px] [&_svg]:size-size-22 [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      <Icon
        className="ml-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100"
        name={IconName.Check}
      />
    </CommandPrimitive.Item>
  )
}

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        "ml-auto pl-space-14 text-15 font-medium",
        className
      )}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
