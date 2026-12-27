const CLOSING_WINDOW =
    ':is([role="dialog"], [role="alertdialog"])[data-closed], [data-base-ui-focus-guard]';

export function isFocusElsewhere(): boolean {
    const { activeElement, body } = document;
    return (
        activeElement !== null &&
        activeElement !== body &&
        activeElement.closest(CLOSING_WINDOW) === null
    );
}
