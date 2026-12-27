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

function fits(
    job: Job,
    { hasImages, machine, roomGb, running }: Place,
): boolean {
    if (job.memoryGb > roomGb || (job.isWithShop && !hasImages)) {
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
        ({ machine, roomGb }) => `${machine} ${roomGb.toFixed(1)} GB`,
    );
    return `Dit heeft ${job.memoryGb} GB geheugen nodig, en er is te weinig ruimte: ${rooms.join(', ')}. Sluit programma's en draai de foute delen opnieuw.`;
}
