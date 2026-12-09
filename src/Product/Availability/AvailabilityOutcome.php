<?php

declare(strict_types=1);

namespace App\Product\Availability;

enum AvailabilityOutcome: string
{
    case Changed = 'changed';
    case Unchanged = 'unchanged';
    case ManagedStock = 'managed_stock';
    case Unsupported = 'unsupported';
    case Stale = 'stale';
    case Failed = 'failed';

    public function message(): string
    {
        return match ($this) {
            self::Changed => __('Bijgewerkt op de website.', 'minomarkt'),
            self::Unchanged => __('Stond al zo, niets gewijzigd.', 'minomarkt'),
            self::ManagedStock => __('Dit product gebruikt voorraadbeheer. Pas de voorraad aan in wp-admin.', 'minomarkt'),
            self::Unsupported => __('Dit product kan hier niet aan of uit. Pas het aan in wp-admin.', 'minomarkt'),
            self::Stale => __('Dit product of deze optie staat niet meer in de actuele lijst. Zoek het opnieuw op via Voorraad.', 'minomarkt'),
            self::Failed => __('Opslaan mislukt. Probeer het opnieuw of pas het aan in wp-admin.', 'minomarkt'),
        };
    }

    public function needsAdmin(): bool
    {
        return match ($this) {
            self::ManagedStock, self::Unsupported, self::Failed => true,
            self::Changed, self::Unchanged, self::Stale => false,
        };
    }
}
