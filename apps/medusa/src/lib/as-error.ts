export function asError(fault: unknown): Error {
    return fault instanceof Error
        ? fault
        : new Error('Something else than an error was thrown', {
              cause: fault,
          });
}
