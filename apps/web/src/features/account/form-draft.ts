import type { Id } from '@minomarkt/shared/shapes/basics';
import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import * as z from 'zod/mini';

const STORAGE_NAME = 'mino-account-draft';
const LONGEST_KEPT_MS = 60 * 60 * 1000;
const SECRET = /password/i;

const DraftValues = z.record(z.string(), z.union([z.string(), z.boolean()]));
export type DraftValues = z.infer<typeof DraftValues>;

const Draft = z.object({
    address: z.string(),
    customerId: z.string(),
    keptAt: z.number(),
    values: DraftValues,
});

interface DraftOwner {
    readonly address: string;
    readonly customerId: Id;
}

export function keepDraft(owner: DraftOwner, values: DraftValues): void {
    const safe = Object.fromEntries(
        Object.entries(values).filter(([name]) => !SECRET.test(name)),
    );
    try {
        window.sessionStorage.setItem(
            STORAGE_NAME,
            JSON.stringify({ ...owner, keptAt: Date.now(), values: safe }),
        );
    } catch (error) {
        reportError(error);
    }
}

const keepers = new Map<HTMLFormElement, () => void>();

export function useDraftKeeper(
    keep: () => void,
): RefObject<HTMLFormElement | null> {
    const form = useRef<HTMLFormElement>(null);
    const keepNow = useEffectEvent(keep);

    useEffect(() => {
        const { current } = form;
        if (current === null) {
            return undefined;
        }
        keepers.set(current, () => keepNow());
        return () => {
            keepers.delete(current);
        };
    }, []);

    return form;
}

export function keepTyped(fields: readonly Element[]): boolean {
    const forms = new Set(fields.map((field) => field.closest('form')));
    const found = [...forms].map((form) => form && keepers.get(form));
    for (const keep of found) {
        keep?.();
    }
    return found.every(Boolean);
}

function readDraft(): z.infer<typeof Draft> | null {
    try {
        const kept: unknown = JSON.parse(
            window.sessionStorage.getItem(STORAGE_NAME) ?? 'null',
        );
        return Draft.safeParse(kept).data ?? null;
    } catch (error) {
        reportError(error);
        return null;
    }
}

export function takeDraft({
    address,
    customerId,
}: DraftOwner): DraftValues | null {
    const draft = readDraft();
    if (draft?.address !== address) {
        return null;
    }
    window.sessionStorage.removeItem(STORAGE_NAME);
    const isFresh = Date.now() - draft.keptAt <= LONGEST_KEPT_MS;
    return isFresh && draft.customerId === customerId ? draft.values : null;
}
