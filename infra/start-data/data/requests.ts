import {
    FormKind,
    RequestBox,
    SignupState,
} from '@minomarkt/shared/values/requests';

import type { StaffKey } from './customers.ts';
import type { Moment } from './moment.ts';

export type RequestAnswers =
    | {
          form: typeof FormKind.Catering;
          name: string;
          phone: string;
          dateInDays: number;
          people: number;
          wishes: string;
      }
    | {
          form: typeof FormKind.Contact;
          name: string;
          email: string;
          message: string;
      }
    | {
          form: typeof FormKind.Newsletter;
          email: string;
          signup: SignupState | null;
      };

export type FormRequest = {
    key: string;
    answers: RequestAnswers;
    box: RequestBox;
    isRead: boolean;
    sentAt: Moment;
    closedAt: Moment | null;
    assignedTo: StaffKey | null;
    page: string;
};

const plain = {
    box: RequestBox.Active,
    isRead: false,
    closedAt: null,
    assignedTo: null,
} as const satisfies Partial<FormRequest>;

const signups: readonly FormRequest[] = Object.values(SignupState).map(
    (state, index) => ({
        ...plain,
        key: `nieuwsbrief-${state}`,
        answers: {
            form: FormKind.Newsletter,
            email: `nieuwsbrief-${index + 1}@example.test`,
            signup: state,
        },
        sentAt: { daysFromNow: -index - 1, time: '11:15' },
        page: '/',
    }),
);

export const requests: readonly FormRequest[] = [
    {
        ...plain,
        key: 'catering-nieuw',
        answers: {
            form: FormKind.Catering,
            name: 'Lotte Verzinsel',
            phone: '+31600000020',
            dateInDays: 21,
            people: 45,
            wishes: 'Graag vegetarisch voor tien mensen, rond 17:00.',
        },
        sentAt: { daysFromNow: 0, time: '09:10' },
        page: '/catering/',
    },
    {
        ...plain,
        key: 'catering-toegewezen',
        answers: {
            form: FormKind.Catering,
            name: 'Buurtclub Nergens',
            phone: '+31600000021',
            dateInDays: 9,
            people: 12,
            wishes: '',
        },
        isRead: true,
        sentAt: { daysFromNow: -2, time: '15:40' },
        assignedTo: 'medewerker',
        page: '/catering/',
    },
    {
        ...plain,
        key: 'catering-gesloten',
        answers: {
            form: FormKind.Catering,
            name: 'Proefbedrijf',
            phone: '+31600000022',
            dateInDays: -10,
            people: 80,
            wishes: 'Drie schalen en veel sla.',
        },
        isRead: true,
        sentAt: { daysFromNow: -40, time: '10:00' },
        closedAt: { daysFromNow: -12, time: '16:00' },
        assignedTo: 'eigenaar',
        page: '/catering/',
    },
    {
        ...plain,
        key: 'catering-twijfel',
        answers: {
            form: FormKind.Catering,
            name: 'Test Test',
            phone: '+31600000023',
            dateInDays: 3,
            people: 1,
            wishes: 'Kijk op https://twijfel.example.test',
        },
        box: RequestBox.Doubtful,
        sentAt: { daysFromNow: -1, time: '03:12' },
        page: '/catering/',
    },
    {
        ...plain,
        key: 'contact-nieuw',
        answers: {
            form: FormKind.Contact,
            name: 'Noor Voorbeeld',
            email: 'noor@example.test',
            message:
                'Ik heb mijn sjaal laten liggen. Is die gevonden?\nHij is groen met strepen.',
        },
        sentAt: { daysFromNow: 0, time: '08:45' },
        page: '/contact/',
    },
    {
        ...plain,
        key: 'contact-gelezen',
        answers: {
            form: FormKind.Contact,
            name: 'Gijs Gast',
            email: 'gijs@example.test',
            message: 'Kan ik bij jullie ook met de fiets terecht?',
        },
        isRead: true,
        sentAt: { daysFromNow: -5, time: '19:30' },
        page: '/contact/',
    },
    {
        ...plain,
        key: 'contact-spam',
        answers: {
            form: FormKind.Contact,
            name: 'Reclame',
            email: 'reclame@example.test',
            message: 'Koop nu verzonnen dingen: https://spam.example.test',
        },
        box: RequestBox.Spam,
        sentAt: { daysFromNow: -3, time: '02:20' },
        page: '/contact/',
    },
    {
        ...plain,
        key: 'contact-prullenbak',
        answers: {
            form: FormKind.Contact,
            name: 'Sam Proef',
            email: 'sam@example.test',
            message: 'Dit was een test, je mag dit weggooien.',
        },
        box: RequestBox.Trash,
        isRead: true,
        sentAt: { daysFromNow: -8, time: '12:00' },
        page: '/contact/',
    },
    ...signups,
    {
        ...plain,
        key: 'nieuwsbrief-twijfel',
        answers: {
            form: FormKind.Newsletter,
            email: 'nieuwsbrief-twijfel@example.test',
            signup: null,
        },
        box: RequestBox.Doubtful,
        sentAt: { daysFromNow: -1, time: '04:05' },
        page: '/kennisbank/',
    },
];
