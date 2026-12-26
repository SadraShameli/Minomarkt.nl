"use client"

import * as React from "react"
import { cn } from "~/lib/utils"
import { OTPInput, OTPInputContext } from "input-otp"

import { Icon, IconName } from "~/components/icons"

function InputOTP({
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInput>) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn(
        "group/input-otp flex w-full max-w-100 items-center gap-2 has-disabled:opacity-45",
        containerClassName
      )}
      spellCheck={false}
      {...props}
    />
  )
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn("flex min-w-0 flex-1 gap-2", className)}
      {...props}
    />
  )
}

function InputOTPSlot({
  index,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  index: number
}) {
  const inputOTPContext = React.useContext(OTPInputContext)
  const { char, hasFakeCaret, isActive } = inputOTPContext.slots[index] ?? {}

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive}
      className={cn(
        "relative grid h-size-60 min-w-0 flex-1 place-items-center rounded-corner-14 border-2 border-primary-700 bg-white text-22 font-bold tabular-nums group-has-aria-invalid/input-otp:border-3 data-[active=true]:field-focus",
        className
      )}
      {...props}
    >
      {char}
      {hasFakeCaret && (
        <span className="absolute h-size-24 w-0.5 animate-caret-blink bg-primary-950 duration-1000" />
      )}
    </div>
  )
}

function InputOTPSeparator({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-separator"
      aria-hidden
      className={cn("shrink-0 [&>svg]:size-size-16", className)}
      {...props}
    >
      <Icon name={IconName.Minus} />
    </div>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot }
