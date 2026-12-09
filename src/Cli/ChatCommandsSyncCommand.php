<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Chat\CommandMenuSyncInput;
use App\Admin\Actor\AdminRole;
use App\Admin\Command\CommandCatalog;
use App\Admin\Command\CommandDescriptor;

final class ChatCommandsSyncCommand extends AdminActionCommand
{
    protected string $name = 'mino chat commands sync';

    protected string $shortDesc = 'Zet het commandomenu (per rol) op elk gekoppeld chatplatform. --dry-run toont alleen de lijst.';

    public function handle(array $args, array $assoc): void
    {
        $this->perform(AdminActionKey::CommandMenuSync, new CommandMenuSyncInput(), $assoc, static function (): void {
            foreach (AdminRole::cases() as $role) {
                \WP_CLI::log(sprintf('%s: %s', $role->label(), implode(' ', array_map(
                    static fn (CommandDescriptor $descriptor): string => '/' . $descriptor->name,
                    CommandCatalog::forRole($role),
                ))));
            }
        });
    }
}
