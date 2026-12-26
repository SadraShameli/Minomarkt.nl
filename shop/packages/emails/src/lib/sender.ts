import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { ActorKind } from '@minomarkt/shared/values/people';

import type { MailMessage, MailOrSmsKind, ShopDetails } from '../define.ts';
import { ALERT_VALUES } from './alerts.ts';

export const MailRoute = {
    Broadcast: 'broadcast',
    Transactional: 'transactional',
} as const;

export type MailRoute = (typeof MailRoute)[keyof typeof MailRoute];

export interface Sender {
    from: string;
    replyTo: string;
    route: MailRoute;
}

type CustomerOf = (values: unknown) => string | null;

const orderCustomer: CustomerOf = (values) =>
    ALERT_VALUES[AlertKind.OrderNew].parse(values).order.contact.email;

const requestSender: CustomerOf = (values) =>
    ALERT_VALUES[AlertKind.RequestNew].parse(values).request.email;

const CUSTOMER_OF: Readonly<Partial<Record<MailOrSmsKind, CustomerOf>>> = {
    [MessageKind.ShopOrderNew]: orderCustomer,
    [MessageKind.ShopOrderCancelled]: orderCustomer,
    [MessageKind.ShopOrderFailed]: orderCustomer,
    [MessageKind.ShopFormNew]: requestSender,
    [MessageKind.ShopFormDoubtful]: requestSender,
    [MessageKind.ShopFormNewsletter]: requestSender,
    [MessageKind.ShopAccountNew]: (values) =>
        ALERT_VALUES[AlertKind.AccountNew].parse(values).email,
    [MessageKind.ShopEmailByHand]: (values) =>
        ALERT_VALUES[AlertKind.EmailByHand].parse(values).oldEmail,
    [MessageKind.ShopOptOutFailed]: (values) =>
        ALERT_VALUES[AlertKind.OptOutFailed].parse(values).email,
    [MessageKind.ShopPasswordChanged]: (values) => {
        const { account, email } =
            ALERT_VALUES[AlertKind.PasswordChanged].parse(values);
        return account === ActorKind.Customer ? email : null;
    },
    [MessageKind.ShopWithdrawal]: (values) =>
        ALERT_VALUES[AlertKind.Withdrawal].parse(values).email,
};

export function senderOf(
    { kind }: Pick<MailMessage, 'kind'>,
    values: unknown,
    { email, name }: ShopDetails,
): Sender {
    if (email === '') {
        throw new Error('Fill in the email address of the shop first');
    }

    return {
        from: `"${name.replaceAll(/["\\]/g, '')}" <${email}>`,
        replyTo: CUSTOMER_OF[kind]?.(values) ?? email,
        route:
            kind === MessageKind.ReviewRequest
                ? MailRoute.Broadcast
                : MailRoute.Transactional,
    };
}
