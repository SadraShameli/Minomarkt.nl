<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum OptionErrorCode: string
{
    case Invalid = 'mino_invalid_options';
    case Unavailable = 'mino_option_inventory_unavailable';

    public static function forFailure(\Throwable $error): self
    {
        return $error instanceof OptionInventoryRejected ? self::Invalid : self::Unavailable;
    }

    public function status(): int
    {
        return $this === self::Invalid ? 400 : 503;
    }
}
