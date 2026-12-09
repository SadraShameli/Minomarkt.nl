<?php

declare(strict_types=1);

namespace App\Cli\Actor;

use App\Admin\Action\AdminAction;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatScreen;

final class CliActorResolver
{
    /**
     * @param array<string, string|bool> $assoc
     */
    public static function resolve(array $assoc): ActorIdentity
    {
        $explicit = self::explicitUser($assoc);
        if ($explicit !== null) {
            return $explicit;
        }

        return ActorIdentity::fromCli(self::osUserLogin(), AdminRole::Owner);
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    public static function forAction(array $assoc, AdminAction $action): ActorIdentity
    {
        if ($action->riskLevel() !== RiskLevel::High && !$action->touchesPersonalData()) {
            return self::resolve($assoc);
        }

        return self::requireExplicitUser($assoc, sprintf(
            'De actie "%s" is High-risk of raakt persoonsgegevens en vereist --user=<wp-login> voor attributie, ook bij --dry-run.',
            $action->key()->value,
        ));
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    public static function forScreen(array $assoc, ChatScreen $screen): ActorIdentity
    {
        if (!$screen->touchesPersonalData()) {
            return self::resolve($assoc);
        }

        return self::requireExplicitUser($assoc, sprintf(
            'Het scherm "%s" toont persoonsgegevens en vereist --user=<wp-login> voor attributie.',
            strtolower($screen->route()->name),
        ));
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    private static function requireExplicitUser(array $assoc, string $refusal): ActorIdentity
    {
        $explicit = self::explicitUser($assoc);
        if ($explicit !== null) {
            return $explicit;
        }

        \WP_CLI::error($refusal);

        return ActorIdentity::fromCli('unknown', null);
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    private static function explicitUser(array $assoc): ?ActorIdentity
    {
        $login = trim((string) \WP_CLI\Utils\get_flag_value($assoc, 'user', ''));
        if ($login === '') {
            $current = wp_get_current_user();

            return $current->exists() ? self::identity($current) : null;
        }

        $user = is_numeric($login) ? get_user_by('id', (int) $login) : get_user_by('login', $login);
        if (!$user instanceof \WP_User) {
            \WP_CLI::error(sprintf('Onbekende WordPress-gebruiker: %s', $login));

            return null;
        }

        return self::identity($user);
    }

    private static function identity(\WP_User $user): ActorIdentity
    {
        $role = user_can($user, 'manage_options') ? AdminRole::Owner : AdminRole::Staff;

        return ActorIdentity::fromCli($user->user_login, $role);
    }

    private static function osUserLogin(): string
    {
        $osUser = trim((string) (getenv('SUDO_USER') ?: getenv('USER') ?: get_current_user()));

        return $osUser !== '' ? $osUser : 'cli';
    }
}
