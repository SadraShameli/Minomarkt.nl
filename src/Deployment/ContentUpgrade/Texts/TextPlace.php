<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

interface TextPlace
{
    public function label(): string;

    public function read(): ?string;

    public function write(string $text): void;
}
