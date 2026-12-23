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
    const form = root.querySelector<HTMLFormElement>(ReviewSelector.Form);
    if (!form) {
        return;
    }

    form.addEventListener('change', ({ target }) => {
        if (
            target instanceof Element &&
            target.matches(ReviewSelector.Rating)
        ) {
            showError(form, false);
        }
    });
    root.addEventListener('submit', (event) => {
        if (event.target !== form) {
            return;
        }

        const stars = Array.from(
            form.querySelectorAll<HTMLInputElement>(ReviewSelector.Rating),
        );
        const isMissing = !stars.some(({ checked }) => checked);
        showError(form, isMissing);
        if (isMissing) {
            event.preventDefault();
            stars[0]?.focus();
        }
    });
}
