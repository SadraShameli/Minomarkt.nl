<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Actor\Administrator;
use App\Admin\Actor\AdministratorRegistry;
use App\Admin\Screen\ScreenRoute;

final class AdminRolesCommand extends Command
{
    private const LIST = 'list';

    private const COLUMNS = ['name', 'role', 'accounts'];

    protected string $name = 'mino admin roles';

    protected string $shortDesc = 'Beheerders en hun rol per chataccount: "list". --format=table|csv|json. Alleen eigenaar; vereist --user=<login>; wordt gelogd.';

    public function __construct(
        private readonly ScreenPrinter $screens,
        private readonly AdministratorRegistry $administrators,
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        if (($args[0] ?? self::LIST) !== self::LIST) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s [--format=table|csv|json]', $this->name, self::LIST));

            return;
        }

        $format = TableFormat::fromAssoc($assoc);
        $viewer = $format !== null ? $this->screens->authorize(ScreenRoute::Who, $assoc) : null;
        if ($format === null || $viewer === null) {
            return;
        }

        $administrators = $this->administrators->all();
        $this->screens->recordView($viewer, sprintf('%d beheerders', count($administrators)), ['format' => $format->value]);

        if ($administrators === []) {
            \WP_CLI::warning('Er staat nog niemand onder Beheerders of in de oude Telegram-lijst; niemand heeft rechten in de chat.');

            return;
        }

        $format->print(array_map($this->row(...), $administrators), self::COLUMNS);
    }

    /**
     * @return array<string, string>
     */
    private function row(Administrator $administrator): array
    {
        return [
            'name' => $administrator->displayName,
            'role' => $administrator->role->label(),
            'accounts' => $administrator->accountsLabel(),
        ];
    }
}
