import { Ga4Event, pushEvent } from '~/scripts/utils';

enum GformEvent {
    ConfirmationLoaded = 'gform_confirmation_loaded',
    PostRender = 'gform_post_render',
}

enum FormSelector {
    Named = '[data-mino-form-name]',
    Errors = '.gform_validation_errors',
}

function formAnchor(formId: number): Element | null {
    return document.querySelector(
        `#gform_wrapper_${formId}, #gform_confirmation_wrapper_${formId}`,
    );
}

function formName(formId: number): string {
    return (
        formAnchor(formId)?.closest<HTMLElement>(FormSelector.Named)?.dataset
            .minoFormName || `form_${formId}`
    );
}

function toFormId(value: unknown): number | null {
    const parsed = Number(value);

    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function onConfirmation(_event: unknown, rawFormId: unknown): void {
    const formId = toFormId(rawFormId);
    if (formId === null) {
        return;
    }

    pushEvent(Ga4Event.GenerateLead, {
        form_id: String(formId),
        form_name: formName(formId),
    });
}

function onRender(_event: unknown, rawFormId: unknown): void {
    const formId = toFormId(rawFormId);
    if (
        formId === null ||
        formAnchor(formId)?.querySelector(FormSelector.Errors) == null
    ) {
        return;
    }

    pushEvent(Ga4Event.FormError, {
        form_id: String(formId),
        form_name: formName(formId),
    });
}

function init(): void {
    const jQueryFactory = window.jQuery;
    if (typeof jQueryFactory !== 'function') {
        return;
    }

    const target = jQueryFactory(document);
    target.on(GformEvent.ConfirmationLoaded, onConfirmation);
    target.on(GformEvent.PostRender, onRender);
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
