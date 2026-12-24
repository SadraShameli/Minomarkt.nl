<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\ProfileSwitch;

final class ProfileStopCommand extends Command
{
    protected string $name = 'mino profile stop';

    protected string $shortDesc = 'Zet de snelheidsmeting uit. De gemaakte metingen blijven staan.';

    public function __construct(private readonly ProfileSwitch $switch = new ProfileSwitch())
    {
    }

    public function handle(array $args, array $assoc): void
    {
        \WP_CLI::success($this->switch->stop() ? 'De meting is uitgezet.' : 'De meting stond al uit.');
    }
}
