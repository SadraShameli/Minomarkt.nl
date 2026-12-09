<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\OAuth\GoogleAuthorizationFailed;
use App\ThirdParty\Google\BusinessProfile\MenuSyncBusy;
use App\ThirdParty\Google\BusinessProfile\MenuSynchronizer;
use App\ThirdParty\Google\BusinessProfile\MenuValidationFailed;

final class GoogleMenuSyncCommand extends Command
{
    private const string DRY_RUN_FLAG = 'dry-run';

    protected string $name = 'mino google menu sync';

    protected string $shortDesc = 'Synchroniseer de menupagina met Google Bedrijfsprofiel. --dry-run toont de menukaart zonder Google aan te roepen.';

    /**
     * @param \Closure(): MenuSynchronizer $synchronizer
     */
    public function __construct(private readonly \Closure $synchronizer)
    {
    }

    public function handle(array $args, array $assoc): void
    {
        $sync = ($this->synchronizer)();
        $dryRun = (bool) \WP_CLI\Utils\get_flag_value($assoc, self::DRY_RUN_FLAG, false);
        if (!$dryRun && !$sync->options->enabled) {
            \WP_CLI::log('Google-menukaart overgeslagen: synchronisatie is uitgeschakeld.');

            return;
        }

        try {
            $menu = $dryRun ? $sync->preview() : $sync->synchronize();
            if ($dryRun) {
                $json = wp_json_encode($menu, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                if ($json === false) {
                    throw new MenuValidationFailed('de menukaart kan niet als JSON worden weergegeven.');
                }
                \WP_CLI::log($json);
            }
            \WP_CLI::success(sprintf(
                '%s: %d categorieën, %d menu-items.',
                $dryRun ? 'Proefcontrole zonder Google-aanroep' : 'Google heeft de menukaart geaccepteerd',
                count($menu->sections),
                $menu->itemCount(),
            ));
        } catch (GoogleAuthorizationFailed|GoogleRequestFailed|MenuValidationFailed|MenuSyncBusy $exception) {
            \WP_CLI::error($exception->getMessage());
        }
    }
}
