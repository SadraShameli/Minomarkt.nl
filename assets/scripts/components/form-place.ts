import { ToastSource } from '~/scripts/types';
import {
    AddressChange,
    assertServed,
    changeAddress,
    emit,
    failureText,
    focusInFreeView,
    forgetFailures,
    Ga4Event,
    LOADING_CLASS,
    MOTION_QUERY,
    onReturn,
    Outcome,
    Package,
    pushEvent,
    request,
    unpackCopy,
    withLoading,
} from '~/scripts/utils';

import { bindForm } from './form-check';
import { keepDraft, restoreDraft } from './form-draft';
import { startMoment, writeMoment } from './form-moment';
import { type FormReply, FormReplyStatus, sendForm } from './form-reply';

enum PlaceSelector {
    Place = '[data-mino-form-place]',
    Named = '[data-mino-form-name]',
    Checked = 'form[data-mino-form-check], [data-mino-site-form] form',
    Moment = '[data-mino-form-moment]',
    Confirmation = '[data-mino-form-confirmation]',
    Invalid = '[aria-invalid="true"]',
    Focus = '[data-mino-form-focus]',
    Submit = 'button[type="submit"]',
    Open = 'a[data-mino-form-open]',
    Entering = '[data-mino-enter]',
}

const BARS_HEIGHT = 272;

const GLIDE: KeyframeAnimationOptions = {
    duration: 450,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

function moves(): boolean {
    return window.matchMedia(MOTION_QUERY).matches;
}

class LeavingError extends Error {
    public constructor(url: string) {
        super(`The page is left for ${url}`);
        this.name = 'LeavingError';
    }
}

function leave(url: string): Promise<never> {
    window.location.assign(url);

    return new Promise((_resolve, reject) => {
        window.addEventListener(
            'pageshow',
            () => reject(new LeavingError(url)),
            { once: true },
        );
    });
}

function withoutJump(address: string): string {
    const page = new URL(address);
    page.hash = '';

    return page.href;
}

class FormPlace {
    private readonly name: string;

    private readonly earlier = new Map<string, string>();

    private address = withoutJump(window.location.href);

    public constructor(private readonly place: HTMLElement) {
        this.name = place.dataset['minoFormPlace'] ?? '';
        this.prepare();
        restoreDraft(place);
        if (place.querySelector(PlaceSelector.Moment)) {
            place.addEventListener('focusin', () => void startMoment(), {
                once: true,
            });
        }
        place.addEventListener('submit', (event) => this.onSubmit(event));
        place.addEventListener('click', (event) => this.onClick(event));
        if (place.querySelector(PlaceSelector.Open)) {
            onReturn(() => {
                void this.return();
            });
        }
    }

    private prepare(): void {
        for (const form of this.place.querySelectorAll<HTMLFormElement>(
            'form',
        )) {
            if (form.matches(PlaceSelector.Checked)) {
                bindForm(form);
            }
            if (form.querySelector('[data-mino-date]')) {
                void import('./calendar').then(({ bindCalendars }) =>
                    bindCalendars(form),
                );
            }
        }
    }

    private onSubmit(event: SubmitEvent): void {
        const { submitter, target } = event;
        const isLeaving =
            this.place.dataset['minoFormLeaves'] !== undefined &&
            submitter?.dataset['minoFormStay'] === undefined;
        if (
            event.defaultPrevented ||
            isLeaving ||
            !(target instanceof HTMLFormElement)
        ) {
            return;
        }

        event.preventDefault();
        const button =
            submitter ??
            target.querySelector<HTMLElement>(PlaceSelector.Submit);
        if (button?.getAttribute('aria-busy') !== 'true') {
            void this.submit(target, button);
        }
    }

    private onClick(event: MouseEvent): void {
        const link =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>(PlaceSelector.Open)
                : null;
        if (
            !link ||
            event.defaultPrevented ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        event.preventDefault();
        void this.follow(link);
    }

    private async follow(link: HTMLAnchorElement): Promise<void> {
        try {
            await withLoading(link, () => this.open(link.href), {
                packing: Package.Letter,
            });
            forgetFailures(ToastSource.Form);
            changeAddress(AddressChange.Push, link.href);
        } catch (error) {
            this.explainFailure(error);
        }
    }

    private async return(): Promise<void> {
        const url = withoutJump(window.location.href);
        const html = this.earlier.get(url);
        if (url === this.address) {
            return;
        }
        if (html === undefined) {
            try {
                await this.open(url);
            } catch (error) {
                this.explainFailure(error);
            }

            return;
        }

        this.address = url;
        this.replace(html);
        this.focus(this.place.querySelector<HTMLElement>(PlaceSelector.Focus));
    }

    private async submit(
        form: HTMLFormElement,
        button: HTMLElement | null,
    ): Promise<void> {
        const position = this.submits().indexOf(button);
        try {
            const reply = await withLoading(
                button ?? form,
                async () => {
                    await writeMoment(form);
                    const answer = await sendForm(form, button);
                    if (answer.status === FormReplyStatus.Elsewhere) {
                        keepDraft(this.place, form);

                        return leave(answer.url);
                    }
                    if (answer.html === '' && answer.url !== '') {
                        await this.open(answer.url);
                    }

                    return answer;
                },
                {
                    outcomeOf: ({ status }) =>
                        status === FormReplyStatus.Sent
                            ? Outcome.Done
                            : Outcome.Left,
                    packing: Package.Letter,
                },
            );
            this.report(reply.status);
            this.settle(reply, position);
        } catch (error) {
            if (!(error instanceof LeavingError)) {
                this.report(FormReplyStatus.Rejected);
            }
            this.explainFailure(error);
        }
    }

    private explainFailure(error: unknown): void {
        if (error instanceof LeavingError) {
            return;
        }

        emit('mino:toast', {
            message: this.place.dataset['minoFormFailed'] ?? failureText(error),
            source: ToastSource.Form,
            type: 'error',
        });
    }

    private settle(
        { html, status, toast, url }: FormReply,
        position: number,
    ): void {
        forgetFailures(ToastSource.Form);
        this.earlier.clear();
        if (url !== '') {
            changeAddress(AddressChange.Replace, url);
            this.address = withoutJump(window.location.href);
        }
        if (html !== '') {
            const from = this.place.offsetHeight;
            this.replace(html);
            const same = this.submits()[position];
            const target = this.place.querySelector<HTMLElement>(
                PlaceSelector.Focus,
            );
            this.focus(
                status === FormReplyStatus.Sent
                    ? (target ?? same)
                    : (same ?? target),
            );
            this.celebrate(from);
        }
        if (toast) {
            emit('mino:toast', toast);
        }
    }

    private submits(): (HTMLElement | null)[] {
        return Array.from(
            this.place.querySelectorAll<HTMLElement>(PlaceSelector.Submit),
        );
    }

    private async open(url: string): Promise<void> {
        const { page, response } = await request(url, async (answer) => ({
            page: await answer.text(),
            response: answer,
        }));
        assertServed(response);
        this.earlier.set(this.address, this.place.outerHTML);
        if (!response.ok || response.redirected || !this.replace(page)) {
            await leave(url);
        }
        this.address = withoutJump(url);
        this.focus(this.place.querySelector<HTMLElement>(PlaceSelector.Focus));
    }

    private replace(html: string): boolean {
        const next = new DOMParser()
            .parseFromString(html, 'text/html')
            .querySelector<HTMLElement>(
                `[data-mino-form-place="${this.name}"]`,
            );
        if (!next) {
            return false;
        }

        for (const part of next.querySelectorAll(PlaceSelector.Entering)) {
            part.removeAttribute('data-mino-enter');
        }
        for (const part of next.querySelectorAll('[aria-busy]')) {
            part.removeAttribute('aria-busy');
            part.classList.remove(LOADING_CLASS);
        }
        unpackCopy(next);
        this.place.replaceChildren(...next.childNodes);
        this.prepare();
        emit('mino:form:placed', { place: this.place });

        return true;
    }

    private confirmation(): HTMLElement | null {
        return this.place.querySelector<HTMLElement>(
            PlaceSelector.Confirmation,
        );
    }

    private focus(otherwise: HTMLElement | null | undefined): void {
        const confirmation = this.confirmation();
        const refused = this.place.querySelector<HTMLElement>(
            PlaceSelector.Invalid,
        );
        if (!confirmation && refused) {
            focusInFreeView(refused);

            return;
        }

        const target = confirmation ?? otherwise;
        target?.focus({ preventScroll: true });
        const fits = this.place.offsetHeight < window.innerHeight - BARS_HEIGHT;
        (fits ? this.place : target)?.scrollIntoView({
            behavior: moves() ? 'smooth' : 'instant',
            block: 'nearest',
        });
    }

    private celebrate(from: number): void {
        const confirmation = this.confirmation();
        if (!confirmation || !moves()) {
            return;
        }

        this.glide(from);
        void import('~/scripts/motion').then(({ playDrawings }) =>
            playDrawings(confirmation),
        );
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

    private report(status: FormReplyStatus): void {
        const id = this.place.dataset['minoSiteForm'];
        if (id === undefined) {
            return;
        }

        const name = this.place.closest<HTMLElement>(PlaceSelector.Named)
            ?.dataset['minoFormName'];
        pushEvent(
            status === FormReplyStatus.Sent
                ? Ga4Event.GenerateLead
                : Ga4Event.FormError,
            { form_id: id, form_name: name ?? `form_${id}` },
        );
    }
}

document
    .querySelectorAll<HTMLElement>(PlaceSelector.Place)
    .forEach((place) => new FormPlace(place));
