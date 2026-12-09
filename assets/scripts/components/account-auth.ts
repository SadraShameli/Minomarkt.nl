function bindPasswordMatch(form: HTMLFormElement): void {
    const pwd = form.querySelector<HTMLInputElement>('[data-mino-pwd]');
    const confirm = form.querySelector<HTMLInputElement>(
        '[data-mino-pwd-confirm]',
    );
    const error = form.querySelector<HTMLElement>('[data-mino-pwd-error]');

    if (!pwd || !confirm || !error) {
        return;
    }

    const setMismatch = (mismatch: boolean): void => {
        confirm.setCustomValidity(mismatch ? 'mismatch' : '');
        confirm.setAttribute('aria-invalid', mismatch ? 'true' : 'false');
        if (mismatch) {
            error.removeAttribute('hidden');
        } else {
            error.setAttribute('hidden', 'true');
        }
    };

    const update = (): void => {
        setMismatch(
            confirm.value !== '' &&
                pwd.value !== '' &&
                pwd.value !== confirm.value,
        );
    };

    pwd.addEventListener('input', update);
    confirm.addEventListener('input', update);
    form.addEventListener('submit', (event) => {
        if (pwd.value !== confirm.value) {
            event.preventDefault();
            setMismatch(true);
            confirm.focus();
        }
    });
}

function init(): void {
    document.querySelectorAll<HTMLFormElement>('form').forEach((form) => {
        if (form.querySelector('[data-mino-pwd-confirm]')) {
            bindPasswordMatch(form);
        }
    });
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
