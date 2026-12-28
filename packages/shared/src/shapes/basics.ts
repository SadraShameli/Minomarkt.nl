import * as z from 'zod';

import { LONGEST_ID, LONGEST_REASON } from '../values/lengths.ts';

export const Id = z.string().trim().min(1).max(LONGEST_ID);
export type Id = z.infer<typeof Id>;

export const ActionKey = z.string().trim().min(8).max(200);
export type ActionKey = z.infer<typeof ActionKey>;

export const Cents = z.int().nonnegative();
export type Cents = z.infer<typeof Cents>;

export const SignedCents = z.int();
export type SignedCents = z.infer<typeof SignedCents>;

export const VatRate = z.int().min(0).max(10_000);
export type VatRate = z.infer<typeof VatRate>;

export const Pieces = z.int().positive();
export type Pieces = z.infer<typeof Pieces>;

export const Moment = z.iso.datetime();
export type Moment = z.infer<typeof Moment>;

export const Day = z.iso.date();
export type Day = z.infer<typeof Day>;

export const ClockTime = z.iso.time({ precision: -1 });
export type ClockTime = z.infer<typeof ClockTime>;

export const Reason = z.string().trim().min(1).max(LONGEST_REASON);
export type Reason = z.infer<typeof Reason>;

export const Received = z.object({ received: z.literal(true) });
export type Received = z.infer<typeof Received>;

export const CodeInput = z.object({ code: z.string().min(1).max(500) });
export type CodeInput = z.infer<typeof CodeInput>;

export const ActionInput = z.object({ key: ActionKey });
export type ActionInput = z.infer<typeof ActionInput>;
