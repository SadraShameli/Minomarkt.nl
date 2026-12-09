<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Screen\Icon;

enum ChatTopic: string
{
    case Orders = 'orders';

    case Alerts = 'alerts';

    case Reports = 'reports';

    case Forms = 'forms';

    case Log = 'log';

    public function label(): string
    {
        return match ($this) {
            self::Orders => 'Bestellingen',
            self::Alerts => 'Meldingen',
            self::Reports => 'Rapporten',
            self::Forms => 'Formulieren',
            self::Log => 'Log',
        };
    }

    public function icon(): Icon
    {
        return match ($this) {
            self::Orders => Icon::Cart,
            self::Alerts => Icon::Warning,
            self::Reports => Icon::Stats,
            self::Forms => Icon::Form,
            self::Log => Icon::Settings,
        };
    }

    public function sharedOnly(): bool
    {
        return $this === self::Log;
    }

    public function silent(): bool
    {
        return match ($this) {
            self::Orders, self::Alerts => false,
            self::Reports, self::Forms, self::Log => true,
        };
    }
}
