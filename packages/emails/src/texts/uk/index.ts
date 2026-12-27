import type { dutchTexts } from '@minomarkt/emails/texts/nl/index';
import type { Translated } from '@minomarkt/shared/translated';

import { account } from './account.ts';
import { frame } from './frame.ts';
import { order } from './order.ts';
import { orders } from './orders.ts';
import { payments } from './payments.ts';
import { privacy } from './privacy.ts';
import { receipts } from './receipts.ts';
import { requests } from './requests.ts';
import { review } from './review.ts';
import { signIn } from './sign-in.ts';
import { sms } from './sms.ts';
import { stock } from './stock.ts';

export const ukrainianTexts: Translated<typeof dutchTexts> = {
    account,
    frame,
    order,
    orders,
    payments,
    privacy,
    receipts,
    requests,
    review,
    signIn,
    sms,
    stock,
};
