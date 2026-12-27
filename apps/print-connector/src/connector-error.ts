export class ConnectorError extends Error {
    public override readonly name = 'ConnectorError';

    public constructor(
        message: string,
        public readonly isUncertain = false,
    ) {
        super(message);
    }
}
