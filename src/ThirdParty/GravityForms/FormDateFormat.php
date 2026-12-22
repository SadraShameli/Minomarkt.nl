<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum FormDateFormat: string
{
    case MonthDaySlash = 'mdy';
    case DaySlash = 'dmy';
    case DayDash = 'dmy_dash';
    case DayDot = 'dmy_dot';
    case YearSlash = 'ymd_slash';
    case YearDash = 'ymd_dash';
    case YearDot = 'ymd_dot';

    public function pattern(): string
    {
        return match ($this) {
            self::MonthDaySlash => 'm/d/y',
            self::DaySlash => 'd/m/y',
            self::DayDash => 'd-m-y',
            self::DayDot => 'd.m.y',
            self::YearSlash => 'y/m/d',
            self::YearDash => 'y-m-d',
            self::YearDot => 'y.m.d',
        };
    }
}
