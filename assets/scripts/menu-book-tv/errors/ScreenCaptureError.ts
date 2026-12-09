export abstract class ScreenCaptureError extends Error {
    protected constructor(reason: string) {
        super(`[Mino TV] screen capture: ${reason}`);
        this.name = new.target.name;
    }
}

export class UnreadableCaptureError extends ScreenCaptureError {
    constructor() {
        super('a capture element lacks its file name, document or format');
    }
}

export class UnprintableScreenError extends ScreenCaptureError {
    constructor(filename: string) {
        super(`${filename} has no print page`);
    }
}

export class ImageNotLoadedError extends ScreenCaptureError {
    constructor(source: string) {
        super(`the image ${source} did not load`);
    }
}

export class ImageWithoutSizeError extends ScreenCaptureError {
    constructor(source: string) {
        super(`the image ${source} has no size`);
    }
}

export class ImageBlockedError extends ScreenCaptureError {
    constructor(source: string) {
        super(
            `the browser blocks reading the image ${source} (another website serves it without permission)`,
        );
    }
}

export class CanvasUnavailableError extends ScreenCaptureError {
    constructor() {
        super('the browser has no canvas to draw on');
    }
}

export class EmptyCaptureError extends ScreenCaptureError {
    constructor(filename: string) {
        super(`${filename} produced no image`);
    }
}
