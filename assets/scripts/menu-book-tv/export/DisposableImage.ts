import { whenLoaded } from './whenLoaded';

export class DisposableImage {
    private readonly frame = document.createElement('iframe');

    readonly element: HTMLImageElement;

    constructor(width: number, height: number) {
        this.frame.hidden = true;
        document.body.append(this.frame);
        const owner = this.frame.contentDocument ?? document;
        this.element = owner.createElement('img');
        this.element.width = width;
        this.element.height = height;
    }

    async load(url: string): Promise<void> {
        this.element.src = url;
        await whenLoaded(this.element);
    }

    dispose(): void {
        this.element.removeAttribute('src');
        this.frame.remove();
    }
}
