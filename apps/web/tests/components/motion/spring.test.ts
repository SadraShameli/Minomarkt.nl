import { describe, expect, it } from 'vitest';

import { swingTo } from '~/components/motion/spring';

const STILL = { place: 0, speed: 0 };
const CALM = { damping: 40, stiffness: 400 };

describe('swingTo', () => {
    it('follows the curve of a spring that does not swing over', () => {
        const { place } = swingTo(1, STILL, CALM, 100);
        expect(place).toBeCloseTo(1 - Math.exp(-2) * 3, 1);
    });

    it('keeps its speed when the goal changes', () => {
        const moving = swingTo(1, STILL, CALM, 50);
        const turned = swingTo(0, moving, CALM, 5);
        expect(moving.speed).toBeGreaterThan(0);
        expect(turned.place).toBeGreaterThan(moving.place);
    });

    it('comes to rest at its goal', () => {
        const { place, speed } = swingTo(1, STILL, CALM, 1000);
        expect(place).toBeCloseTo(1, 3);
        expect(speed).toBeCloseTo(0, 3);
    });

    it('stays in place while no time has passed', () => {
        expect(swingTo(1, STILL, CALM, 0)).toEqual(STILL);
    });
});
