declare module 'bootstrap' {
    interface BaseOptions {
        [key: string]: unknown;
    }

    interface ToastOptions extends BaseOptions {
        animation?: boolean;
        autohide?: boolean;
        delay?: number;
    }

    export class Toast {
        constructor(element: Element, options?: ToastOptions);
        show(): void;
        hide(): void;
        dispose(): void;
        static getInstance(element: Element): Toast | null;
        static getOrCreateInstance(
            element: Element,
            options?: ToastOptions,
        ): Toast;
    }

    interface ModalOptions extends BaseOptions {
        backdrop?: boolean | 'static';
        focus?: boolean;
        keyboard?: boolean;
    }

    export class Modal {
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

    interface OffcanvasOptions extends BaseOptions {
        backdrop?: boolean | 'static';
        keyboard?: boolean;
        scroll?: boolean;
    }

    export class Offcanvas {
        constructor(element: Element, options?: OffcanvasOptions);
        show(relatedTarget?: Element): void;
        hide(): void;
        toggle(relatedTarget?: Element): void;
        dispose(): void;
        static getInstance(element: Element): Offcanvas | null;
        static getOrCreateInstance(
            element: Element,
            options?: OffcanvasOptions,
        ): Offcanvas;
    }

    export class Collapse {
        constructor(element: Element, options?: BaseOptions);
        show(): void;
        hide(): void;
        toggle(): void;
        dispose(): void;
        static getInstance(element: Element): Collapse | null;
        static getOrCreateInstance(
            element: Element,
            options?: BaseOptions,
        ): Collapse;
    }

    export class Dropdown {
        constructor(element: Element, options?: BaseOptions);
        show(): void;
        hide(): void;
        toggle(): void;
        update(): void;
        dispose(): void;
        static getInstance(element: Element): Dropdown | null;
        static getOrCreateInstance(
            element: Element,
            options?: BaseOptions,
        ): Dropdown;
    }
}
