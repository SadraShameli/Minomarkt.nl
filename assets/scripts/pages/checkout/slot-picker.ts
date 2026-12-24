import { emit } from '~/scripts/utils';

import { explain, hasMessage } from './field-message';

const DATE = '[data-mino-slot-date]';
const TIME = '[data-mino-slot-time]';
const DAY = '[data-mino-slot-day]';
const DATE_LENGTH = 10;

export class SlotPicker {
    private readonly dates: readonly HTMLInputElement[];

    private readonly days: readonly HTMLElement[];

    public constructor(private readonly picker: HTMLElement) {
        this.dates = [...picker.querySelectorAll<HTMLInputElement>(DATE)];
        this.days = [...picker.querySelectorAll<HTMLElement>(DAY)];
        picker.addEventListener('change', () => {
            this.showChosenDay();
            emit('mino:slot:selected', {});
        });
        this.showChosenDay();
    }

    public get value(): string {
        return this.time?.value ?? '';
    }

    public choose(value: string): void {
        const day = this.days.find(
            ({ dataset }) =>
                dataset.minoSlotDay === value.slice(0, DATE_LENGTH),
        );
        const date = this.dates.find(
            (candidate) => candidate.value === day?.dataset.minoSlotDay,
        );
        const time = day?.querySelector<HTMLSelectElement>(TIME);
        if (!date || !time) {
            return;
        }

        const isOffered = [...time.options].some(
            (option) => option.value === value && !option.disabled,
        );
        date.checked = true;
        time.value = isOffered ? value : '';
        this.showChosenDay();
        if (!isOffered && !hasMessage(time)) {
            explain(time, this.picker.dataset.minoSlotTaken ?? '');
        }
    }

    private get time(): HTMLSelectElement | null {
        return (
            this.days
                .find((day) => !day.hidden)
                ?.querySelector<HTMLSelectElement>(TIME) ?? null
        );
    }

    private showChosenDay(): void {
        const chosen = this.dates.find((date) => date.checked)?.value;
        for (const day of this.days) {
            const isChosen = day.dataset.minoSlotDay === chosen;
            const time = day.querySelector<HTMLSelectElement>(TIME);
            day.hidden = !isChosen;
            if (time) {
                time.disabled = !isChosen;
            }
        }
    }
}
