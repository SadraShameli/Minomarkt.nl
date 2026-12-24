import type { CardLook, CardState, PileShape } from './pose';

import { lookOf } from './pose';
import { now, type Pace } from './timing';
import { Track } from './track';
import { GROW, PILE } from './values';
import { Words } from './words';

enum CardClass {
    Card = 'mino-card-pile__card',
    Content = 'mino-card-pile__content',
    Edge = 'mino-card-pile__edge',
    Face = 'mino-card-pile__face',
    Shade = 'mino-card-pile__shade',
    Sheet = 'mino-card-pile__sheet',
    Tint = 'mino-card-pile__tint',
}

type TrackName = 'fanned' | 'gone' | 'landed' | 'lift' | 'position';

const BARELY_VISIBLE = 0.01;
const FADES = ['content', 'shade', 'tint', 'visible'] as const;

function layer(name: CardClass): HTMLElement {
    const element = document.createElement('span');
    element.className = name;
    element.setAttribute('aria-hidden', 'true');

    return element;
}

export class PiledCard {
    public readonly element = document.createElement('div');

    public readonly words: null | Words;

    private readonly edge = layer(CardClass.Edge);

    private readonly shade = layer(CardClass.Shade);

    private readonly sheet = layer(CardClass.Sheet);

    private readonly tint = layer(CardClass.Tint);

    private readonly faded: Record<
        (typeof FADES)[number],
        readonly HTMLElement[]
    >;

    private readonly tracks: Record<TrackName, Track> = {
        fanned: new Track(0),
        gone: new Track(0),
        landed: new Track(1),
        lift: new Track(0),
        position: new Track(0),
    };

    private bend = 0;

    private covers = false;

    private drawn: null | PileShape = null;

    private height = 0;

    private isChanged = true;

    private isFront = true;

    private isWaiting = false;

    private playing: Animation[] = [];

    public constructor(
        public readonly face: HTMLElement,
        content?: HTMLElement,
    ) {
        this.element.className = CardClass.Card;
        face.classList.add(CardClass.Face);
        if (content) {
            const clip = document.createElement('div');
            clip.className = CardClass.Content;
            content.before(clip);
            clip.append(content);
            this.words = new Words(clip);
        } else {
            this.words = null;
        }
        face.prepend(this.sheet);
        face.append(this.tint, this.shade);
        this.element.append(this.edge, face);
        this.faded = {
            content: content ? [content] : [],
            shade: [this.shade],
            tint: [this.tint],
            visible: [face, this.edge],
        };
    }

    public get end(): number {
        return Math.max(...Object.values(this.tracks).map(({ end }) => end));
    }

    public get place(): number {
        return this.tracks.position.goal;
    }

    public steer(
        name: TrackName,
        goal: number,
        pace: null | Pace,
        delay = 0,
    ): void {
        this.isChanged =
            this.tracks[name].go(goal, pace, delay) || this.isChanged;
    }

    public jump(name: TrackName, value: number): void {
        this.tracks[name].jump(value);
        this.isChanged = true;
    }

    public placeAt(index: number, count: number): void {
        const bend = count > 1 ? Math.sin((Math.PI * index) / (count - 1)) : 0;
        this.isChanged ||= bend !== this.bend || this.isFront !== (index === 0);
        this.bend = bend;
        this.isFront = index === 0;
    }

    public resize(height: number, isAnimated: boolean): void {
        if (height === this.height) {
            return;
        }
        if (this.height > 0 && isAnimated) {
            const scale = `1 ${this.height / height}`;
            for (const part of [this.sheet, this.tint, this.shade, this.edge]) {
                part.animate({ scale: [scale, '1 1'] }, GROW);
            }
        }
        this.height = height;
        this.element.style.height = `${height}px`;
    }

    public fold(covers: boolean): void {
        this.jump('landed', 0);
        this.covers = covers;
        this.isWaiting = true;
    }

    public land(pace: null | Pace, delay = 0): void {
        this.steer('landed', 1, pace, delay);
        this.isWaiting = false;
    }

    public draw(shape: PileShape): void {
        if (!this.isChanged && shape === this.drawn) {
            return;
        }
        this.isChanged = false;
        this.drawn = shape;

        const start = now();
        const duration = this.end - start;
        const last = lookOf(this.stateAt(Math.max(this.end, start)), shape);
        for (const animation of this.playing) {
            animation.cancel();
        }
        this.playing = [];
        this.settle(
            this.isWaiting ? { ...last, visible: BARELY_VISIBLE } : last,
        );
        if (duration <= PILE.frame) {
            return;
        }

        const frames = Math.max(2, Math.round(duration / PILE.frame));
        const looks = Array.from({ length: frames }, (_, index) =>
            lookOf(this.stateAt(start + (duration * index) / frames), shape),
        );
        looks.push(last);
        const options = { duration, easing: 'linear' };
        this.play(
            this.element.animate(
                { transform: looks.map(({ transform }) => transform) },
                options,
            ),
            start,
        );
        for (const name of FADES) {
            const values = looks.map((look) => look[name]);
            if (values.every((value) => value === last[name])) {
                continue;
            }
            for (const element of this.faded[name]) {
                this.play(element.animate({ opacity: values }, options), start);
            }
        }
    }

    private play(animation: Animation, start: number): void {
        animation.startTime = start;
        this.playing.push(animation);
    }

    private settle(look: CardLook): void {
        this.element.style.transform = look.transform;
        this.element.style.zIndex = String(-this.place);
        for (const name of FADES) {
            for (const element of this.faded[name]) {
                element.style.opacity = String(look[name]);
            }
        }
    }

    private stateAt(time: number): CardState {
        const { fanned, gone, landed, lift, position } = this.tracks;

        return {
            bend: this.bend,
            covers: this.covers,
            fanned: fanned.at(time),
            gone: gone.at(time),
            isFront: this.isFront,
            landed: landed.at(time),
            lift: lift.at(time),
            position: position.at(time),
        };
    }
}
