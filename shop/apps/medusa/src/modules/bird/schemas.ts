import { z } from 'zod';

import { SendDetails } from '../../lib/sending.ts';

export const SmsStatus = {
    Accepted: 'accepted',
    Canceled: 'canceled',
    Delivered: 'delivered',
    Expired: 'expired',
    Failed: 'failed',
    Rejected: 'rejected',
    Scheduled: 'scheduled',
    Sent: 'sent',
    Undelivered: 'undelivered',
} as const;

export type SmsStatus = (typeof SmsStatus)[keyof typeof SmsStatus];

export const SmsContent = z.object({ text: z.string().min(1) });

export type SmsContent = z.infer<typeof SmsContent>;

export const SmsDetails = SendDetails;

export type SmsDetails = z.infer<typeof SmsDetails>;

export const SmsNotification = z.object({
    content: SmsContent,
    provider_data: SmsDetails,
    template: z.string().min(1),
    to: z.string().min(1),
});

export const AcceptedSms = z.object({ id: z.string().min(1) });

export const SmsAnswer = z.object({ status: z.enum(SmsStatus) });

export const BirdProblem = z.object({
    error: z.object({ code: z.string() }),
});
