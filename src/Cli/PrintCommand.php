<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\Print\PrintRequeueInput;
use App\Admin\Screen\ScreenRoute;

final class PrintCommand extends AdminActionCommand
{
    private const STATUS = 'status';

    private const REQUEUE = 'requeue';

    protected string $name = 'mino print';

    protected string $shortDesc = 'Bonprinter: "status [nummer]" toont de wachtrij, "requeue <nummer>" zet een bon opnieuw in de wachtrij.';

    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly ScreenPrinter $screens,
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        $mode = $args[0] ?? self::STATUS;
        $number = trim((string) ($args[1] ?? ''));

        if ($mode === self::STATUS) {
            $this->screens->show(ScreenRoute::Print, $number, $assoc);

            return;
        }

        if ($mode !== self::REQUEUE) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s [nummer] | %s <nummer>', $this->name, self::STATUS, self::REQUEUE));

            return;
        }

        try {
            $input = PrintRequeueInput::fromArgument($number);
        } catch (InvalidAdminActionInput) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s <nummer>', $this->name, self::REQUEUE));

            return;
        }

        $this->perform(AdminActionKey::PrintRequeue, $input, $assoc);
    }
}
