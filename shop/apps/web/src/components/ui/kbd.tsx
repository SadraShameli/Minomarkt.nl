import { cn } from "~/lib/utils"

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "pointer-events-none inline-flex h-size-28 w-fit min-w-size-28 items-center justify-center gap-1 rounded-xs bg-primary-100 px-2 font-sans text-16 font-bold text-primary-950 select-none in-data-[slot=tooltip-content]:bg-white/20 in-data-[slot=tooltip-content]:text-white [&_svg:not([class*='size-'])]:size-size-16",
        className
      )}
      {...props}
    />
  )
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("inline-flex items-center gap-1", className)}
      {...props}
    />
  )
}

export { Kbd, KbdGroup }
