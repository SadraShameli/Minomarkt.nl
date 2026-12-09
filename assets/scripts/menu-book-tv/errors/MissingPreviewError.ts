export class MissingPreviewError extends Error {
    constructor() {
        super(
            '[Mino TV] the screen preview is used outside ScreenPreviewContext',
        );
        this.name = 'MissingPreviewError';
    }
}
