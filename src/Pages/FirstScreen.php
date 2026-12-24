<?php

declare(strict_types=1);

namespace App\Pages;

final class FirstScreen
{
    private const int BEAT = 40;

    private const int LAST_BEAT = 24;

    private int $delay = 0;

    public function beatOf(string $entrance): int
    {
        $beat = (int) round($this->delay / self::BEAT);
        $this->delay += Entrance::from($entrance)->step();

        return min($beat, self::LAST_BEAT);
    }
}
