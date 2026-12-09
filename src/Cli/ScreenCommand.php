<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\ScreenRoute;

abstract class ScreenCommand extends Command
{
    public function __construct(private readonly ScreenPrinter $printer)
    {
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    protected function show(ScreenRoute $route, string $argument, array $assoc): void
    {
        $this->printer->show($route, $argument, $assoc);
    }
}
