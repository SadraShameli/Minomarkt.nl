function part(card: HTMLElement, name: string): HTMLElement | null {
    return card.querySelector<HTMLElement>(`[data-mino-address-${name}]`);
}

export function initAddressDelete(card: HTMLElement): void {
    const actions = part(card, 'actions');
    const question = part(card, 'question');
    const ask = part(card, 'delete');
    const keep = part(card, 'keep');
    if (!actions || !question || !ask || !keep) {
        return;
    }

    const toggle = (isAsking: boolean, focus: HTMLElement): void => {
        actions.hidden = isAsking;
        question.hidden = !isAsking;
        focus.focus();
    };

    ask.addEventListener('click', (event) => {
        event.preventDefault();
        toggle(true, keep);
    });
    keep.addEventListener('click', (event) => {
        event.preventDefault();
        toggle(false, ask);
    });
}
