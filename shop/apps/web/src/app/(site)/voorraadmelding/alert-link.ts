import { CodeInput } from '@minomarkt/shared/shapes/answers';
import * as z from 'zod';

export const AlertAct = {
    Confirm: 'code',
    Stop: 'stop',
} as const;

export type AlertAct = (typeof AlertAct)[keyof typeof AlertAct];

export const AlertLink = z.union([
    z
        .object({ [AlertAct.Confirm]: CodeInput.shape.code })
        .transform(({ code }) => ({ act: AlertAct.Confirm, code })),
    z
        .object({ [AlertAct.Stop]: CodeInput.shape.code })
        .transform(({ stop: code }) => ({ act: AlertAct.Stop, code })),
]);
export type AlertLink = z.output<typeof AlertLink>;
