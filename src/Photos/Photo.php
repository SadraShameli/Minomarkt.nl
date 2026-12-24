<?php

declare(strict_types=1);

namespace App\Photos;

interface Photo
{
    public function src(): string;

    public function srcset(): string;

    public function avifSrcset(): string;

    public function width(): int;

    public function height(): int;

    public function alt(): string;
}
