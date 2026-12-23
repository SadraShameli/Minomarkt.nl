import { MOTION_QUERY } from '~/scripts/utils';

interface Instance {
    dpDiv: { 0: HTMLElement };
}

interface DatePickerOptions {
    [name: string]: unknown;
    beforeShow: (
        this: unknown,
        field: HTMLElement,
        instance: Instance,
    ) => boolean;
}

type DatePickerFilter = (
    options: DatePickerOptions,
    formId: string | undefined,
    fieldId: string | undefined,
    field: Readonly<Record<number, HTMLInputElement>>,
) => DatePickerOptions;

declare global {
    interface Window {
        gform?: {
            addFilter: (
                hook: 'gform_datepicker_options_pre_init',
                callback: DatePickerFilter,
            ) => void;
        };
    }
}

const HEADER_ROOM = 112;
const FIRST_SUNDAY = 4;
const YEAR = 1970;

function names(
    count: number,
    dateOf: (index: number) => number,
    options: Intl.DateTimeFormatOptions,
): string[] {
    const format = new Intl.DateTimeFormat(document.documentElement.lang, {
        ...options,
        timeZone: 'UTC',
    });

    return Array.from({ length: count }, (_, index) =>
        format.format(dateOf(index)),
    );
}

function dayNames(weekday: 'long' | 'short'): string[] {
    return names(7, (day) => Date.UTC(YEAR, 0, FIRST_SUNDAY + day), {
        weekday,
    });
}

function place(input: HTMLElement, panel: HTMLElement): void {
    const field = input.getBoundingClientRect();
    const height = panel.offsetHeight;
    const missing = height - (window.innerHeight - field.bottom);
    const isAbove = missing > 0 && field.top - HEADER_ROOM >= height;
    const top = isAbove ? field.top - height : field.bottom;
    panel.style.top = `${String(top + window.scrollY)}px`;
    if (missing > 0 && !isAbove) {
        window.scrollBy({
            behavior: window.matchMedia(MOTION_QUERY).matches
                ? 'smooth'
                : 'instant',
            top: Math.min(missing, field.top - HEADER_ROOM),
        });
    }
}

window.gform?.addFilter(
    'gform_datepicker_options_pre_init',
    (options, _formId, _fieldId, { 0: input }) => {
        const months = new Intl.RelativeTimeFormat(
            document.documentElement.lang,
            { numeric: 'auto' },
        );
        if (input) {
            input.autocomplete = 'off';
            input.inputMode = 'none';
        }

        return {
            ...options,
            beforeShow(this: unknown, field: HTMLElement, instance: Instance) {
                queueMicrotask(() => {
                    place(field, instance.dpDiv[0]);
                });

                return options.beforeShow.call(this, field, instance);
            },
            changeMonth: false,
            changeYear: false,
            dayNames: dayNames('long'),
            dayNamesMin: dayNames('short'),
            minDate: 0,
            monthNames: names(12, (month) => Date.UTC(YEAR, month), {
                month: 'long',
            }),
            nextText: months.format(1, 'month'),
            prevText: months.format(-1, 'month'),
            showAnim: window.matchMedia(MOTION_QUERY).matches ? 'fadeIn' : '',
            showOn: 'focus',
            showOtherMonths: false,
        };
    },
);
