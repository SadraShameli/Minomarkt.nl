import type { BrowserEvent } from '@minomarkt/shared/shapes/measuring';

type SendEvent = (event: BrowserEvent) => void;

const kept: BrowserEvent[] = [];
let sender: SendEvent | null = null;
let isRefused = false;

function passOn(): void {
    while (sender) {
        const event = kept.shift();
        if (!event) {
            return;
        }
        sender(event);
    }
}

export function measure(event: BrowserEvent): void {
    if (isRefused) {
        return;
    }
    kept.push(event);
    passOn();
}

export function connectMeasure(send: SendEvent | null): void {
    sender = send;
    isRefused = send === null;
    if (isRefused) {
        kept.length = 0;
    }
    passOn();
}
