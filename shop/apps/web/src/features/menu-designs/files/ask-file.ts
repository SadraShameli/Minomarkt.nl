import * as z from 'zod';

import { type DownloadFault, FaultReason } from '../board/board-state';

export const MenuFileFault = z.object({ photo: z.string() });

export type MenuFileFault = z.infer<typeof MenuFileFault>;

type FileFault = Omit<DownloadFault, 'screens'>;

const LONGEST_WAIT_MS = 30_000;
const TOO_MANY = 429;

export class FileNotMade extends Error {
    public constructor(public readonly fault: FileFault) {
        super(`The file of the menu was not made: ${fault.reason}`);
    }
}

async function faultOf(answer: Response): Promise<FileFault> {
    if (answer.status === TOO_MANY) {
        return { reason: FaultReason.Limit };
    }
    const told = MenuFileFault.safeParse(
        await answer.json().catch(() => null),
    );

    return told.success
        ? { photo: told.data.photo, reason: FaultReason.Photo }
        : { reason: FaultReason.Other };
}

export function faultFrom(error: unknown): FileFault {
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
