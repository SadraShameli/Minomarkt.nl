<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum ButtonPlacement
{
    case Passwordless;
    case Account;
    case WordPress;

    public function platformClass(): string
    {
        return $this === self::WordPress ? 'button button-secondary' : '';
    }

    public function centered(): bool
    {
        return $this === self::Passwordless;
    }

    public function spaced(): bool
    {
        return $this !== self::Passwordless;
    }
}
