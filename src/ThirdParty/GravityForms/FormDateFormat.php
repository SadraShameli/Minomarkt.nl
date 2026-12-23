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

    public function placeholder(): string
    {
        return match ($this) {
            self::MonthDaySlash => __('mm/dd/yyyy', 'gravityforms'),
            self::DaySlash => __('dd/mm/yyyy', 'gravityforms'),
            self::DayDash => __('dd-mm-yyyy', 'gravityforms'),
            self::DayDot => __('dd.mm.yyyy', 'gravityforms'),
            self::YearSlash => __('yyyy/mm/dd', 'gravityforms'),
            self::YearDash => __('yyyy-mm-dd', 'gravityforms'),
            self::YearDot => __('yyyy.mm.dd', 'gravityforms'),
        };
    }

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
