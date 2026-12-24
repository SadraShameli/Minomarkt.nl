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

    public function usesPlatformStyles(): bool
    {
        return $this === self::WordPress;
    }
}
