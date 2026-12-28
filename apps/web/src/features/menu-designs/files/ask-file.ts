import * as z from 'zod/mini';

import {
    type DownloadFault,
    FaultReason,
} from '~/features/menu-designs/board/board-state';

const PhotoFault = z.object({ photo: z.string() });

type AskFault = Omit<DownloadFault, 'screens'>;

const LONGEST_WAIT_MS = 30_000;
const SIGNED_OUT = 401;

class FileNotMade extends Error {
    public constructor(public readonly fault: AskFault) {
        super(`The file of the menu was not made: ${fault.reason}`);
    }
}

async function faultOf(answer: Response): Promise<AskFault> {
    if (answer.status === SIGNED_OUT) {
        return { reason: FaultReason.SignedOut };
    }
    const told = PhotoFault.safeParse(await answer.json().catch(() => null));

    return told.success
        ? { photo: told.data.photo, reason: FaultReason.Photo }
        : { reason: FaultReason.Other };
}

export function faultFrom(error: unknown): AskFault {
    if (error instanceof FileNotMade) {
        return error.fault;
    }

    return {
        reason: navigator.onLine ? FaultReason.Other : FaultReason.Offline,
    };
}

export async function askFile(
    address: string,
    stopped: AbortSignal,
): Promise<Blob> {
    stopped.throwIfAborted();
    const asking = new AbortController();
    const leave = (): void => asking.abort();
    const clock = window.setTimeout(leave, LONGEST_WAIT_MS);
    stopped.addEventListener('abort', leave);
    try {
        const answer = await fetch(address, { signal: asking.signal });
        window.clearTimeout(clock);
        if (!answer.ok) {
            throw new FileNotMade(await faultOf(answer));
        }

        return await answer.blob();
    } finally {
        window.clearTimeout(clock);
        stopped.removeEventListener('abort', leave);
    }
}
