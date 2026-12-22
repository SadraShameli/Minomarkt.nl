const BUTTON_SELECTOR = '.back-to-top';
const NEWSLETTER_SELECTOR = '[data-mino-form-name="newsletter"]';
const VISIBLE_CLASS = 'show';
const VISIBLE_AFTER = 250;

function coversNewsletter(): boolean {
    const form = document.querySelector(NEWSLETTER_SELECTOR);

    return (
        form !== null && form.getBoundingClientRect().top < window.innerHeight
    );
}

function initBackToTop(): void {
    const button = document.querySelector(BUTTON_SELECTOR);
    if (!button) {
        return;
    }

    document.addEventListener('scroll', () => {
        button.classList.toggle(
            VISIBLE_CLASS,
            window.scrollY > VISIBLE_AFTER && !coversNewsletter(),
        );
    });

    button.addEventListener('click', () => {
        window.scrollTo({ behavior: 'smooth', top: 0 });
    });
}

document.addEventListener('DOMContentLoaded', initBackToTop);
