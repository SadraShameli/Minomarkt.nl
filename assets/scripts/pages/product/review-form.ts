enum ReviewSelector {
    Form = '[data-mino-review-form]',
    Rating = 'input[type="radio"][name="rating"]',
    Error = '[data-mino-rating-error]',
}

function showError(form: HTMLFormElement, isMissing: boolean): void {
    const error = form.querySelector<HTMLElement>(ReviewSelector.Error);
    if (error) {
        error.textContent = isMissing
            ? (error.dataset.minoRatingError ?? '')
            : '';
        error.hidden = !isMissing;
    }
    for (const star of form.querySelectorAll(ReviewSelector.Rating)) {
        if (isMissing) {
            star.setAttribute('aria-invalid', 'true');
        } else {
            star.removeAttribute('aria-invalid');
        }
    }
}

export function initReviewForm(root: HTMLElement): void {
    root.addEventListener('change', ({ target }) => {
        const form =
            target instanceof Element && target.matches(ReviewSelector.Rating)
                ? target.closest<HTMLFormElement>(ReviewSelector.Form)
                : null;
        if (form) {
            showError(form, false);
        }
    });
    root.querySelector(ReviewSelector.Form)?.parentElement?.addEventListener(
        'submit',
        (event) => {
            const form = event.target;
            if (
                !(form instanceof HTMLFormElement) ||
                !form.matches(ReviewSelector.Form)
            ) {
                return;
            }

            const stars = Array.from(
                form.querySelectorAll<HTMLInputElement>(ReviewSelector.Rating),
            );
            const isMissing = !stars.some(({ checked }) => checked);
            showError(form, isMissing);
            if (isMissing) {
                event.preventDefault();
                window.setTimeout(() => stars[0]?.focus());
            }
        },
        true,
    );
}
