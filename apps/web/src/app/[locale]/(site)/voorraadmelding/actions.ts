'use server';

import { ProblemCode } from '@minomarkt/shared/problems';

import {
    answerAfter,
    type LinkAnswer,
} from '~/features/link-notice/link-answer';
import { confirmStockAlert, stopStockAlert } from '~/server/shop';

import { AlertAct, AlertLink } from './alert-link';

const ACTS = {
    [AlertAct.Confirm]: confirmStockAlert,
    [AlertAct.Stop]: stopStockAlert,
} as const;

export async function answerStockAlert(
    previous: LinkAnswer,
    form: FormData,
): Promise<LinkAnswer> {
    const link = AlertLink.safeParse(Object.fromEntries(form));
    return answerAfter(
        previous,
        link.success
            ? await ACTS[link.data.act]({ code: link.data.code })
            : { code: ProblemCode.LinkUnknown, values: {} },
    );
}
