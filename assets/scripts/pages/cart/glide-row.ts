import { fold } from '~/scripts/utils';

export function glideRow(row: HTMLElement, opens: boolean): Promise<void> {
    return new Promise((resolve) => {
        fold({
            box: row,
            opens,
            settle: resolve,
            show: (visible) => {
                row.hidden = !visible;
            },
        });
    });
}
