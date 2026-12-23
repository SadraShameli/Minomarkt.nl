import {
    Ga4Event,
    MOTION_QUERY,
    pushEvent,
    withLoading,
} from '~/scripts/utils';

import { bindForm } from './form-check';

enum FormSelector {
    Place = '[data-mino-site-form]',
    Named = '[data-mino-form-name]',
    Proof = '[data-mino-form-proof]',
    Message = '[data-mino-form-message]',
    Confirmation = '[data-mino-form-confirmation]',
    Invalid = '[aria-invalid="true"]',
    Refusal = '[data-mino-form-message]:not([hidden])',
}

enum FormStatus {
    Sent = 'sent',
    Rejected = 'rejected',
}

const GLIDE: KeyframeAnimationOptions = {
    duration: 450,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

interface FormReply {
    html: string;
    status: FormStatus;
}

function isReply(value: unknown): value is FormReply {
    return (
        typeof value === 'object' &&
        value !== null &&
        'html' in value &&
        typeof value.html === 'string' &&
        'status' in value &&
        (value.status === FormStatus.Sent ||
            value.status === FormStatus.Rejected)
    );
}

async function send(form: HTMLFormElement): Promise<FormReply> {
    const response = await fetch(window.location.href.split('#')[0] ?? '', {
        body: new FormData(form),
        headers: { Accept: 'application/json' },
        method: 'POST',
    });
    const reply: unknown = await response.json();
    if (!isReply(reply)) {
        throw new Error(`Unexpected form reply (${String(response.status)})`);
    }

    return reply;
}

class SiteForm {
    public constructor(private readonly place: HTMLElement) {
        this.bind();
    }

    private bind(): void {
        const form = this.place.querySelector('form');
        if (!form) {
            return;
        }

        const proof = form.querySelector<HTMLInputElement>(FormSelector.Proof);
        if (proof) {
            proof.value = proof.dataset['minoFormProof'] ?? '';
        }
        bindForm(form);
        form.addEventListener('submit', (event) => {
            if (!event.defaultPrevented) {
                event.preventDefault();
                void this.submit(form);
            }
        });
        if (form.querySelector('[data-mino-date]')) {
            void import('./calendar').then(({ bindCalendars }) =>
                bindCalendars(form),
            );
        }
    }

    private async submit(form: HTMLFormElement): Promise<void> {
        const button = form.querySelector<HTMLElement>('[type="submit"]');
        const isBusy = button?.getAttribute('aria-busy') === 'true';
        if (!button || isBusy) {
            return;
        }

        try {
            const reply = await withLoading(button, () => send(form));
            this.report(reply.status);
            this.show(reply);
        } catch {
            this.fail(form);
        }
    }

    private show({ html }: FormReply): void {
        const next = new DOMParser()
            .parseFromString(html, 'text/html')
            .querySelector(FormSelector.Place);
        const moves = window.matchMedia(MOTION_QUERY).matches;
        const from = this.place.offsetHeight;
        this.place.replaceChildren(...(next?.childNodes ?? []));
        this.bind();
        const confirmation = this.place.querySelector<HTMLElement>(
            FormSelector.Confirmation,
        );
        if (confirmation && moves) {
            this.glide(from);
            void import('~/scripts/motion').then(({ playDrawings }) =>
                playDrawings(confirmation),
            );
        }
        const news =
            confirmation ??
            this.place.querySelector<HTMLElement>(
                `${FormSelector.Invalid}, ${FormSelector.Refusal}`,
            );
        news?.focus({ preventScroll: true });
        news?.scrollIntoView({
            behavior: moves ? 'smooth' : 'instant',
            block: 'center',
        });
    }

    private glide(from: number): void {
        this.place.animate(
            [
                { height: `${String(from)}px`, overflow: 'clip' },
                {
                    height: `${String(this.place.offsetHeight)}px`,
                    overflow: 'clip',
                },
            ],
            GLIDE,
        );
    }

    private fail(form: HTMLFormElement): void {
        const message = form.querySelector<HTMLElement>(FormSelector.Message);
        if (message) {
            message.textContent = message.dataset['minoFormFailed'] ?? '';
            message.hidden = false;
        }
        this.report(FormStatus.Rejected);
    }

    private report(status: FormStatus): void {
        const id = this.place.dataset['minoSiteForm'] ?? '';
        const name = this.place.closest<HTMLElement>(FormSelector.Named)
            ?.dataset['minoFormName'];
        pushEvent(
            status === FormStatus.Sent
                ? Ga4Event.GenerateLead
                : Ga4Event.FormError,
            { form_id: id, form_name: name ?? `form_${id}` },
        );
    }
}

document
    .querySelectorAll<HTMLElement>(FormSelector.Place)
    .forEach((place) => new SiteForm(place));
