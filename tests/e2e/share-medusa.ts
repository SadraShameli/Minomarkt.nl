import type { Socket } from 'bun';

interface Line {
    isOver: boolean;
    other: Socket<Line> | null;
    waiting: Buffer[];
}

const [port = '', ...programs] = process.argv.slice(2);
let turn = 0;

function pass(from: Socket<Line>): void {
    const { isOver, other, waiting } = from.data;
    while (other !== null) {
        const [next] = waiting;
        if (next === undefined) {
            if (isOver) {
                other.end();
            } else {
                from.resume();
            }
            return;
        }
        const written = Math.max(0, other.write(next));
        if (written < next.length) {
            waiting[0] = next.subarray(written);
            from.pause();
            return;
        }
        waiting.shift();
    }
}

function close(socket: Socket<Line>): void {
    socket.data.isOver = true;
    pass(socket);
}

const handlers = {
    close,
    data: (socket: Socket<Line>, bytes: Buffer) => {
        socket.data.waiting.push(Buffer.from(bytes));
        pass(socket);
    },
    drain: ({ data: { other } }: Socket<Line>) => {
        if (other) {
            pass(other);
        }
    },
    error: close,
};

Bun.listen<Line>({
    hostname: '127.0.0.1',
    port: Number(port),
    socket: {
        ...handlers,
        open: (visitor) => {
            visitor.data = { isOver: false, other: null, waiting: [] };
            const program = programs[turn % programs.length] ?? '';
            turn += 1;
            void Bun.connect<Line>({
                data: { isOver: false, other: visitor, waiting: [] },
                hostname: '127.0.0.1',
                port: Number(program),
                socket: {
                    ...handlers,
                    connectError: () => {
                        visitor.end();
                    },
                    open: (medusa) => {
                        visitor.data.other = medusa;
                        pass(visitor);
                    },
                },
            });
        },
    },
});
