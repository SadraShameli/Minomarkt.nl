const CONFIRM_SELECTOR = 'form[data-mino-confirm]';

document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches(CONFIRM_SELECTOR)) {
        return;
    }

    const message = form.dataset.minoConfirm ?? '';
    if (message !== '' && !window.confirm(message)) {
        event.preventDefault();
    }
});
