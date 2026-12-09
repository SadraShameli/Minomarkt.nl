<?php

declare(strict_types=1);

namespace App\Admin\Command;

enum CommandSection: string
{
    case Orders = 'orders';

    case Stock = 'stock';

    case Reports = 'reports';

    case Admin = 'admin';

    case Forms = 'forms';

    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Orders => 'Bestellingen',
            self::Stock => 'Voorraad',
            self::Reports => 'Rapporten',
            self::Admin => 'Beheer',
            self::Forms => 'Formulieren',
            self::Other => 'Overig',
        };
    }
}
