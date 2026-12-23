<?php

declare(strict_types=1);

namespace App\Photos;

enum PhotoWidth: int
{
    case Tile = 480;
    case Card = 900;

    private const string NAME_PREFIX = 'mino-';

    public function sizeName(): string
    {
        return self::NAME_PREFIX . $this->value;
    }
}
