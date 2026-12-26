"use client"

import * as React from "react"
import { Field as FieldPrimitive } from "@base-ui/react/field"
import { cn } from "~/lib/utils"

import { fieldLook } from "~/components/ui/input"

function TextareaControl({
  defaultValue,
  disabled,
  id,
  name,
  value,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <FieldPrimitive.Control
      defaultValue={defaultValue}
      disabled={disabled}
      id={id}
      name={name}
      value={value}
      render={<textarea {...props} {...(id !== undefined && { id })} />}
    />
  )
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <TextareaControl
      data-slot="textarea"
      className={cn(
        fieldLook,
        "block field-sizing-content min-h-size-170 resize-none px-space-20 py-space-16",
        className
      )}
      {...props}
    />
  )
}

export { Textarea, TextareaControl }
