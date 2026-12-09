<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

enum PrintConsoleRoute: string
{
    case Board = 'board';
    case RequestJob = 'request';
    case Activate = 'activate';
    case Cancel = 'cancel';
    case Pair = 'stations';
    case Revoke = 'revoke';
    case Settings = 'settings';

    public function method(): string
    {
        return $this === self::Board ? 'GET' : 'POST';
    }

    public function handler(): string
    {
        return match ($this) {
            self::RequestJob => 'requestJob',
            self::Pair => 'pair',
            default => $this->value,
        };
    }
}
