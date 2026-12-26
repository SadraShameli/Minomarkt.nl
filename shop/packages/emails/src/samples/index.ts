import type { ChatKind, MailOrSmsKind } from '../define.ts';
import { customerSamples } from './customers.ts';
import { orderSamples } from './order-messages.ts';
import { shopSamples } from './shop.ts';

export interface Sample {
    name: string;
    values: unknown;
}

export type Samples<Kind extends string> = Readonly<
    Partial<Record<Kind, readonly Sample[]>>
>;

export const samples: Samples<MailOrSmsKind> = {
    ...orderSamples,
    ...customerSamples,
    ...shopSamples,
};
export const chatSamples: Samples<ChatKind> = {};
