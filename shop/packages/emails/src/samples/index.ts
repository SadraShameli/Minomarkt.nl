import type { ChatKind, MailOrSmsKind } from '../define.ts';

export interface Sample {
    name: string;
    values: unknown;
}

export type Samples<Kind extends string> = Readonly<
    Partial<Record<Kind, readonly Sample[]>>
>;

export const samples: Samples<MailOrSmsKind> = {};
export const chatSamples: Samples<ChatKind> = {};
