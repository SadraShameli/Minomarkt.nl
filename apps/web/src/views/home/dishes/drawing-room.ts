import { DrawingName } from '~/components/drawings/names';
import type { MotionStyle } from '~/components/motion/timing';

interface Room {
    readonly fit: number;
    readonly foot: number;
    readonly tall: number;
}

const WHOLE: Room = { fit: 1, foot: 0, tall: 1 };

const ROOMS: Readonly<Partial<Record<DrawingName, Room>>> = {
    [DrawingName.Ayran]: { fit: 1, foot: 0.04, tall: 1.24 },
    [DrawingName.Bag]: { fit: 1, foot: 0, tall: 1.1 },
    [DrawingName.Burger]: { fit: 1, foot: 0.03, tall: 1.08 },
    [DrawingName.Calzone]: { fit: 0.77, foot: 0.35, tall: 1.62 },
    [DrawingName.Can]: { fit: 1, foot: 0.03, tall: 1.12 },
    [DrawingName.DishBaklava]: { fit: 0.95, foot: 0.08, tall: 1.27 },
    [DrawingName.DishPizza]: { fit: 1, foot: 0.07, tall: 1.13 },
    [DrawingName.DishPlatter]: { fit: 0.76, foot: 0.14, tall: 1.55 },
    [DrawingName.DishWrap]: { fit: 1, foot: 0.01, tall: 1.04 },
    [DrawingName.Fries]: { fit: 1, foot: 0.04, tall: 1.11 },
    [DrawingName.HeartPizza]: { fit: 1, foot: 0.08, tall: 1.15 },
    [DrawingName.Kapsalon]: { fit: 0.88, foot: 0.17, tall: 1.34 },
    [DrawingName.Kumpir]: { fit: 0.93, foot: 0.14, tall: 1.43 },
    [DrawingName.Nuggets]: { fit: 0.87, foot: 0.13, tall: 1.4 },
    [DrawingName.Salad]: { fit: 0.95, foot: 0.08, tall: 1.24 },
    [DrawingName.TurkishPizza]: { fit: 1, foot: 0.06, tall: 1.12 },
    [DrawingName.Wings]: { fit: 0.83, foot: 0.14, tall: 1.42 },
};

export function drawingRoom(name: DrawingName): MotionStyle {
    const { fit, foot, tall } = ROOMS[name] ?? WHOLE;

    return {
        '--fit': String(fit),
        '--foot': String(foot),
        '--tall': String(tall),
    };
}
