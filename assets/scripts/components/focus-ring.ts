const POINTER_ATTRIBUTE = 'data-mino-pointer';
const MODIFIER_KEYS = new Set([
    'Alt',
    'AltGraph',
    'CapsLock',
    'Control',
    'Fn',
    'Meta',
    'Shift',
]);
const root = document.documentElement;

document.addEventListener(
    'pointerdown',
    () => root.setAttribute(POINTER_ATTRIBUTE, ''),
    { capture: true, passive: true },
);
document.addEventListener(
    'keydown',
    ({ altKey, ctrlKey, key, metaKey }) => {
        const isShortcut = ctrlKey || metaKey || (altKey && key !== 'Tab');
        if (!isShortcut && !MODIFIER_KEYS.has(key)) {
            root.removeAttribute(POINTER_ATTRIBUTE);
        }
    },
    { capture: true },
);
