import { on } from './events';

export enum AddressChange {
    Push = 'pushState',
    Replace = 'replaceState',
}

export function changeAddress(
    change: AddressChange,
    url: string,
    state: unknown = null,
): void {
    if (window.minoTags) {
        window.minoTags.changeAddress(change, state, url);
    } else {
        window.history[change](state, '', url);
    }
}

export function onReturn(run: () => void): void {
    window.addEventListener('popstate', run);
    on('mino:address:returned', run);
}
