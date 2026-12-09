declare global {
    interface Window {
        gform?: {
            addFilter: (
                hook: string,
                callback: (...args: unknown[]) => unknown,
            ) => void;
        };
    }
}

window.gform?.addFilter(
    'gform_datepicker_options_pre_init',
    (...args: unknown[]) => {
        const options = args[0];
        if (options === null || typeof options !== 'object') {
            return options;
        }

        return { ...options, minDate: 0 };
    },
);

export {};
