import { initDepartments } from './departments';
import { initShutter } from './shutter';

export function init(root: HTMLElement): void {
    initDepartments(root);
    initShutter(root);
}
