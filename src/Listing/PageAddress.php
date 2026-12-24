<?php

declare(strict_types=1);

namespace App\Listing;

interface PageAddress
{
    public function forPage(int $page): string;
}
