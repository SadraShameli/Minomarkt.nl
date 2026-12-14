import { emit } from '~/scripts/utils';

export class SlotPicker {
    private static readonly MILLISECONDS_PER_SECOND = 1000;

    private constructor(
        private readonly dateSelect: HTMLSelectElement,
        private readonly timeSelects: NodeListOf<HTMLSelectElement>,
        preferenceTime: string,
    ) {
        dateSelect.addEventListener('change', () => {
            this.showDay(dateSelect.value);
            emit('mino:slot:selected', {});
        });
        timeSelects.forEach((select) => {
            select.addEventListener('change', () => {
                emit('mino:slot:selected', {});
            });
        });

        this.showDay(dateSelect.value);

        const options = this.availableOptions();
        const preferred =
            preferenceTime !== ''
                ? options.find(
                      (option) =>
                          SlotPicker.startTime(option.value) === preferenceTime,
                  )
                : undefined;

        if (preferred) {
            this.selectOption(preferred);
            return;
        }

        this.selectClosest(options);
    }

    public static bind(picker: HTMLElement): void {
        if (picker.dataset.minoSlotBound === 'true') {
            return;
        }

        const dateSelect = picker.querySelector<HTMLSelectElement>(
            '[data-mino-slot-date]',
        );
        const timeSelects = picker.querySelectorAll<HTMLSelectElement>(
            '[data-mino-slot-time]',
        );
        if (!dateSelect || timeSelects.length === 0) {
            return;
        }

        picker.dataset.minoSlotBound = 'true';
        new SlotPicker(
            dateSelect,
            timeSelects,
            picker.dataset.minoSlotPreference ?? '',
        );
    }

    private static startTime(value: string): string {
        const timePart = (value.split('|')[0] ?? '').split(' ')[1] ?? '';
        return timePart.substring(0, 5);
    }

    private static timestampMs(option: HTMLOptionElement): number {
        const seconds = Number(option.dataset.minoSlotTimestamp ?? '');
        return Number.isFinite(seconds) && seconds > 0
            ? seconds * SlotPicker.MILLISECONDS_PER_SECOND
            : NaN;
    }

    private availableOptions(): HTMLOptionElement[] {
        return Array.from(this.timeSelects).flatMap((select) =>
            Array.from(select.options).filter(
                (option) => !option.disabled && option.value !== '',
            ),
        );
    }

    private showDay(targetDate: string): void {
        this.dateSelect.value = targetDate;
        this.timeSelects.forEach((select) => {
            const panel = select.closest<HTMLElement>('[data-mino-slot-day]');
            const active = panel?.dataset.minoSlotDay === targetDate;
            select.disabled = !active;
            if (panel) {
                panel.hidden = !active;
            }
        });
    }

    private selectOption(option: HTMLOptionElement): void {
        const select = option.closest<HTMLSelectElement>(
            '[data-mino-slot-time]',
        );
        const panel = select?.closest<HTMLElement>('[data-mino-slot-day]');
        if (!select || !panel) {
            return;
        }

        this.showDay(panel.dataset.minoSlotDay ?? '');
        select.value = option.value;
    }

    private selectClosest(options: HTMLOptionElement[]): void {
        const now = Date.now();
        let closest: HTMLOptionElement | null = null;
        let closestDistance = Infinity;

        for (const option of options) {
            const timestamp = SlotPicker.timestampMs(option);
            if (!Number.isFinite(timestamp)) {
                continue;
            }

            const distance = Math.abs(timestamp - now);
            if (distance < closestDistance) {
                closest = option;
                closestDistance = distance;
            }
        }

        if (closest) {
            this.selectOption(closest);
        }
    }
}

function init(): void {
    document
        .querySelectorAll<HTMLElement>('[data-mino-slot-picker]')
        .forEach(SlotPicker.bind);
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}

document.addEventListener('updated_checkout', init);
