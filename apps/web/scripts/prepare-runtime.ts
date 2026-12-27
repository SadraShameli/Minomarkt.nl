import { config } from 'zod';

const NativeDate = Date;
const isInstance = Function.prototype[Symbol.hasInstance];

class RuntimeDate extends NativeDate {
    static [Symbol.hasInstance](value: unknown): boolean {
        return isInstance.call(isClock(this) ? NativeDate : this, value);
    }
}

function isClock(type: Pick<DateConstructor, 'prototype'>): boolean {
    return type.prototype === RuntimeDate.prototype;
}

const { prototype, ...statics } = Object.getOwnPropertyDescriptors(NativeDate);
Object.defineProperties(RuntimeDate, statics);
const clock = new Proxy(RuntimeDate, { apply: () => NativeDate() });
Object.defineProperty(globalThis, 'Date', { value: clock });

config({ jitless: true });
