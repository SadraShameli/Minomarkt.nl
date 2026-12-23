declare module 'bootstrap/js/dist/modal' {
    interface ModalOptions {
        backdrop?: boolean | 'static';
        focus?: boolean;
        keyboard?: boolean;
    }

    export default class Modal {
        constructor(element: Element, options?: ModalOptions);
        show(relatedTarget?: Element): void;
        hide(): void;
        toggle(relatedTarget?: Element): void;
        dispose(): void;
        static getInstance(element: Element): Modal | null;
        static getOrCreateInstance(
            element: Element,
            options?: ModalOptions,
        ): Modal;
    }
}
