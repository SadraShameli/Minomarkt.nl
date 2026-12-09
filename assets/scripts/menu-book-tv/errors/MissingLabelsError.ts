export class MissingLabelsError extends Error {
    constructor() {
        super('[Mino TV] labels are used outside LabelsContext');
        this.name = 'MissingLabelsError';
    }
}
