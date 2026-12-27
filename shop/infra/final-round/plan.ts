import { Machine } from './machines.ts';
import type { Job } from './parts.ts';

export interface Place {
    readonly hasImages: boolean;
    readonly machine: Machine;
    readonly roomGb: number;
    readonly running: readonly Job[];
}

export interface Chosen {
    readonly job: Job;
    readonly machine: Machine;
}

export function machinesFor(
    { isMeasured, machines }: Job,
    places: readonly Pick<Place, 'machine'>[],
): readonly Machine[] {
    const present = machines.filter((name) =>
        places.some(({ machine }) => machine === name),
    );
    return isMeasured && present.includes(Machine.Pc) ? [Machine.Pc] : present;
}

export function roomFor(
    { containersGb = 0, memoryGb }: Job,
    machine: Machine,
): number {
    return machine === Machine.Mac ? memoryGb - containersGb : memoryGb;
}

function fits(
    job: Job,
    { hasImages, machine, roomGb, running }: Place,
): boolean {
    if (roomFor(job, machine) > roomGb || (job.isWithShop && !hasImages)) {
        return false;
    }
    if (running.length === 0) {
        return true;
    }
    if (
        machine === Machine.Mac ||
        job.isMeasured ||
        running.some(({ isMeasured }) => isMeasured) ||
        (job.isWithShop && running.some(({ isWithShop }) => isWithShop))
    ) {
        return false;
    }
    const used = running.reduce((sum, { memoryGb }) => sum + memoryGb, 0);
    return used + job.memoryGb <= roomGb;
}

export function chooseNext(
    waiting: readonly Job[],
    places: readonly Place[],
): Chosen | null {
    for (const job of waiting) {
        for (const machine of machinesFor(job, places)) {
            const place = places.find((one) => one.machine === machine);
            if (place && fits(job, place)) {
                return { job, machine };
            }
        }
    }
    return null;
}

export function waitsForRoom(
    waiting: readonly Job[],
    places: readonly Place[],
): boolean {
    const roomy = places.map((place) => ({
        ...place,
        roomGb: Number.POSITIVE_INFINITY,
    }));
    return chooseNext(waiting, roomy) !== null;
}

export function whyNowhere(job: Job, places: readonly Place[]): string {
    const wanted = places.filter(({ machine }) =>
        machinesFor(job, places).includes(machine),
    );
    if (wanted.length === 0) {
        return `Dit draait alleen op: ${job.machines.join(', ')}. Die computer doet niet mee.`;
    }
    if (job.isWithShop && wanted.every(({ hasImages }) => !hasImages)) {
        return 'De images van deze versie zijn niet gebouwd.';
    }
    const rooms = wanted.map(
        ({ machine, roomGb }) =>
            `${machine} ${roomGb.toFixed(1)} van ${roomFor(job, machine)} GB`,
    );
    return `Er is te weinig geheugen vrij: ${rooms.join(', ')}. Sluit programma's en draai de foute delen opnieuw.`;
}
