import { CardGlide } from './card-glide';

enum PasswordLoginSelector {
    Form = 'form[data-mino-password-login]',
    Section = '[data-mino-login-password]',
    Link = '[data-mino-login-link]',
    Switch = '[data-mino-login-switch]',
    SwitchLabel = 'span',
    Card = '[data-mino-login-card]',
    Title = '[data-mino-login-title]',
}

interface Parts {
    section: HTMLElement;
    link: HTMLButtonElement;
    toggle: HTMLElement;
    label: HTMLElement;
    username: HTMLInputElement;
    password: HTMLInputElement;
}

const EMAIL_PATTERN = '[^\\s@]+@[^\\s@]+\\.[^\\s@]+';

function partsOf(form: HTMLFormElement): Parts | null {
    const section = form.querySelector<HTMLElement>(
        PasswordLoginSelector.Section,
    );
    const link = form.querySelector<HTMLButtonElement>(
        PasswordLoginSelector.Link,
    );
    const toggle = form.querySelector<HTMLElement>(
        PasswordLoginSelector.Switch,
    );
    const label = toggle?.querySelector<HTMLElement>(
        PasswordLoginSelector.SwitchLabel,
    );
    const username = form.elements.namedItem('username');
    const password = form.elements.namedItem('password');

    return section &&
        link &&
        toggle &&
        label &&
        username instanceof HTMLInputElement &&
        password instanceof HTMLInputElement
        ? { label, link, password, section, toggle, username }
        : null;
}

function showPassword(parts: Parts, isShown: boolean): void {
    const { label, link, section, toggle, username } = parts;
    section.hidden = !isShown;
    link.hidden = isShown;
    link.type = isShown ? 'button' : 'submit';
    if (isShown) {
        username.removeAttribute('pattern');
    } else {
        username.pattern = EMAIL_PATTERN;
    }
    label.textContent =
        (isShown
            ? toggle.dataset['minoLabelLink']
            : toggle.dataset['minoLabelPassword']) ?? '';
    username.dispatchEvent(new Event('input', { bubbles: true }));
}

export function initPasswordLogin(root: ParentNode): void {
    const form = root.querySelector<HTMLFormElement>(
        PasswordLoginSelector.Form,
    );
    const parts = form ? partsOf(form) : null;
    const card = form?.closest<HTMLElement>(PasswordLoginSelector.Card);
    if (!form || !parts || !card) {
        return;
    }

    const glide = new CardGlide(
        card,
        form,
        root.querySelector<HTMLElement>(PasswordLoginSelector.Title),
    );
    const change = (isShown: boolean): void => {
        glide.run(() => showPassword(parts, isShown), isShown ? 1 : -1);
    };

    const { password, section, toggle, username } = parts;
    toggle.setAttribute('role', 'button');
    toggle.addEventListener('keydown', (event) => {
        if (event.key === ' ') {
            event.preventDefault();
            toggle.click();
        }
    });
    toggle.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) {
            return;
        }

        event.preventDefault();
        const isShown = section.hidden !== false;
        change(isShown);
        const next = isShown && username.value !== '' ? password : username;
        next.focus({ preventScroll: true });
    });

    const followPasswordManager = (): void => {
        if (section.hidden && password.value !== '') {
            change(true);
        }
    };
    password.addEventListener('input', followPasswordManager);
    password.addEventListener('change', followPasswordManager);
    followPasswordManager();
}
