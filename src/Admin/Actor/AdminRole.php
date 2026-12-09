<?php

declare(strict_types=1);

namespace App\Admin\Actor;

enum AdminRole: string
{
    case Owner = 'owner';

    case Staff = 'staff';

    public function atLeast(self $minimum): bool
    {
        return self::rank($this) >= self::rank($minimum);
    }

    public function label(): string
    {
        return match ($this) {
            self::Owner => __('Eigenaar', 'minomarkt'),
            self::Staff => __('Medewerker', 'minomarkt'),
        };
    }

    public function pluralLabel(): string
    {
        return match ($this) {
            self::Owner => __('Eigenaren', 'minomarkt'),
            self::Staff => __('Medewerkers', 'minomarkt'),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        $choices = [];
        foreach (self::cases() as $role) {
            $choices[$role->value] = $role->label();
        }

        return $choices;
    }

    private static function rank(self $role): int
    {
        return match ($role) {
            self::Staff => 0,
            self::Owner => 1,
        };
    }
}
