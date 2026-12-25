import { forgetTab, readTab, writeTab } from '~/scripts/utils';

import type { SlotPicker } from './slot-picker';

const STORAGE_KEY = 'mino-checkout';
const SLOT = 'mino_pickup_slot';
const CONFIRMATION = 'mino_pickup_ack';
const CONFIRMED = '1';
const TYPED = [
    'billing_first_name',
    'billing_last_name',
    'billing_phone',
    'pickup_notes',
] as const;

type TextField = HTMLInputElement | HTMLTextAreaElement;

function stored(): Map<string, string> {
    const saved: unknown = JSON.parse(readTab(STORAGE_KEY) ?? '{}');

    return new Map(
        Object.entries(saved ?? {}).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
    );
}

export function forgetDraft(): void {
    forgetTab(STORAGE_KEY);
}

export class CheckoutDraft {
    private readonly values = stored();

    public constructor(
        private readonly form: HTMLFormElement,
        private readonly slots: SlotPicker | null,
    ) {}

    public keep(): void {
        this.restore();
        this.form.addEventListener('input', () => this.save());
        this.form.addEventListener('change', () => this.save());
    }

    private fields(): TextField[] {
        return TYPED.map((name) => this.form.elements.namedItem(name)).filter(
            (field): field is TextField =>
                field instanceof HTMLInputElement ||
                field instanceof HTMLTextAreaElement,
        );
    }

    private get confirmation(): HTMLInputElement | null {
        const field = this.form.elements.namedItem(CONFIRMATION);

        return field instanceof HTMLInputElement ? field : null;
    }

    private restore(): void {
        for (const field of this.fields()) {
            const value = this.values.get(field.name);
            if (value !== undefined && field.value === field.defaultValue) {
                field.value = value;
            }
        }

        const { confirmation } = this;
        if (confirmation && this.values.get(CONFIRMATION) === CONFIRMED) {
            confirmation.checked = true;
        }

        const slot = this.values.get(SLOT);
        if (slot) {
            this.slots?.choose(slot);
        }
    }

    private save(): void {
        for (const field of this.fields()) {
            if (
                this.values.has(field.name) ||
                field.value !== field.defaultValue
            ) {
                this.values.set(field.name, field.value);
            }
        }
        if (this.slots) {
            this.values.set(SLOT, this.slots.value);
        }
        const { confirmation } = this;
        if (confirmation) {
            this.values.set(
                CONFIRMATION,
                confirmation.checked ? CONFIRMED : '',
            );
        }
        writeTab(STORAGE_KEY, JSON.stringify(Object.fromEntries(this.values)));
    }
}
