export class MissingStageError extends Error {
    constructor() {
        super('[Mino TV] a download started without an export stage');
        this.name = 'MissingStageError';
    }
}
