import { CateringBar } from './catering-bar';
import { initServing } from './serving';
import { initStart } from './start';

export function init(root: HTMLElement): void {
    initStart(root);
    initServing(root);
    CateringBar.mount(root);
}
