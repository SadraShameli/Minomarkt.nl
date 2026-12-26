export type ClockTime = `${number}:${number}`;

export type Moment = {
    daysFromNow: number;
    time: ClockTime;
};
