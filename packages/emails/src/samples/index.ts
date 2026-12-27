import type { MailOrSmsKind } from '../define.ts';
import { customerSamples } from './customers.ts';
import { orderSamples } from './order-messages.ts';
import type { Samples } from './sample.ts';
import { shopSamples } from './shop.ts';

export const samples: Samples<MailOrSmsKind> = {
    ...orderSamples,
    ...customerSamples,
    ...shopSamples,
};
