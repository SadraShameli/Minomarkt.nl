import * as z from 'zod/mini';

import { requestJson } from '~/scripts/utils';

const ACTION = 'mino_form_start';
const FIELD = '[data-mino-form-moment]';
const SHORTEST_MS = 3600;
const LONGEST_MS = 12 * 60 * 60 * 1000;

const replySchema = z.object({ stamp: z.string() });

interface Start {
    at: number;
    stamp: string;
}

let start: Promise<Start | null> | null = null;

async function request(): Promise<Start | null> {
    const address = new URL(window.MinoData.ajaxUrl, window.location.href);
    address.searchParams.set('action', ACTION);
    try {
        const { payload } = await requestJson(address);
        const { stamp } = replySchema.parse(payload);

        return { at: Date.now(), stamp };
    } catch {
        start = null;

        return null;
    }
}

export function startMoment(): Promise<Start | null> {
    start ??= request();

    return start;
}

export async function writeMoment(form: HTMLFormElement): Promise<void> {
    const field = form.querySelector<HTMLInputElement>(FIELD);
    if (!field) {
        return;
    }

    let moment = await startMoment();
    if (moment && Date.now() - moment.at > LONGEST_MS) {
        start = null;
        moment = await startMoment();
    }
    if (!moment) {
        return;
    }

    const rest = SHORTEST_MS - (Date.now() - moment.at);
    if (rest > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, rest));
    }
    field.value = moment.stamp;
}
