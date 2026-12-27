'use client';

import { type Ref, useImperativeHandle, useRef } from 'react';

import { apiRoutes } from '~/lib/routes';

const SHORTEST_AFTER_FOCUS_MS = 3600;
const SHORTEST_AFTER_CHALLENGE_MS = 3100;
const LONGEST_EXTRA_WAIT_MS = 5000;
const KEPT_FOR_MS = 12 * 60 * 60 * 1000;

export interface SpamCheckHandle {
    readonly start: () => void;
    readonly takeProof: () => Promise<string | null>;
}

interface Check {
    readonly proof: Promise<string | null>;
    readonly startedAt: number;
}

function waitUntil(moment: number): Promise<null> {
    return new Promise((resolve) => {
        window.setTimeout(resolve, Math.max(0, moment - Date.now()), null);
    });
}

function readPayload(event: Event): string | null {
    const detail: unknown = event instanceof CustomEvent ? event.detail : null;
    return typeof detail === 'object' &&
        detail !== null &&
        'payload' in detail &&
        typeof detail.payload === 'string'
        ? detail.payload
        : null;
}

function hasStopped(event: Event): boolean {
    const detail: unknown = event instanceof CustomEvent ? event.detail : null;
    return (
        typeof detail === 'object' &&
        detail !== null &&
        'state' in detail &&
        (detail.state === 'error' || detail.state === 'expired')
    );
}

function solve(place: HTMLElement, challenge: string): Promise<string | null> {
    const widget = document.createElement('altcha-widget');
    const settings = {
        auto: 'onload',
        challenge,
        configuration: JSON.stringify({ humanInteractionSignature: false }),
        display: 'invisible',
        language: 'nl',
    };
    for (const [name, value] of Object.entries(settings)) {
        widget.setAttribute(name, value);
    }
    const solved = new Promise<string | null>((resolve) => {
        widget.addEventListener('verified', (event) => {
            resolve(readPayload(event));
        });
        widget.addEventListener('statechange', (event) => {
            if (hasStopped(event)) {
                resolve(null);
            }
        });
    });
    place.replaceChildren(widget);
    return solved;
}

async function findProof(place: HTMLElement): Promise<string | null> {
    try {
        const [answer] = await Promise.all([
            fetch(apiRoutes.requestChallenge, { cache: 'no-store' }),
            import('altcha').then(() => import('altcha/i18n/nl')),
        ]);
        if (!answer.ok) {
            return null;
        }
        const challenge = await answer.text();
        const earliest = Date.now() + SHORTEST_AFTER_CHALLENGE_MS;
        const proof = await solve(place, challenge);
        await waitUntil(earliest);
        return proof;
    } catch (error) {
        reportError(error);
        return null;
    }
}

export function SpamCheck({ ref }: { readonly ref: Ref<SpamCheckHandle> }) {
    const place = useRef<HTMLDivElement>(null);
    const check = useRef<Check | null>(null);

    useImperativeHandle(ref, () => {
        function begin(): Check {
            const present = check.current;
            if (
                present !== null &&
                Date.now() - present.startedAt < KEPT_FOR_MS
            ) {
                return present;
            }
            const begun = {
                proof:
                    place.current === null
                        ? Promise.resolve(null)
                        : findProof(place.current),
                startedAt: Date.now(),
            };
            check.current = begun;
            return begun;
        }
        return {
            start: () => {
                begin();
            },
            takeProof: async () => {
                const { proof, startedAt } = begin();
                await waitUntil(startedAt + SHORTEST_AFTER_FOCUS_MS);
                const found = await Promise.race([
                    proof,
                    waitUntil(Date.now() + LONGEST_EXTRA_WAIT_MS),
                ]);
                check.current = null;
                return found;
            },
        };
    }, []);

    return <div aria-hidden className="hidden" ref={place} />;
}
