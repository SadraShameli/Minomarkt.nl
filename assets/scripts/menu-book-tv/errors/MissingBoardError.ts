export class MissingBoardError extends Error {
    constructor() {
        super('[Mino TV] the board is used outside BoardContext');
        this.name = 'MissingBoardError';
    }
}
