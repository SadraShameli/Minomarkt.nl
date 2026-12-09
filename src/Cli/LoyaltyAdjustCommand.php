<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\Loyalty\LoyaltyAdjustInput;
use App\Customer\CustomerDirectory;
use App\Customer\Points\PointsAdjuster;

final class LoyaltyAdjustCommand extends AdminActionCommand
{
    private const REASON_FLAG = 'reason';

    private const REFERENCE_FLAG = 'reference';

    protected string $name = 'mino loyalty adjust';

    protected string $shortDesc = 'Corrigeer Mino Punten: <klant-ID|e-mail> <+/-punten> --reason="..." [--reference=]. Altijd met --user=<login>: eerst --dry-run, dan --confirm. Dezelfde --reference wordt nooit twee keer geboekt.';

    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly CustomerDirectory $customers,
        private readonly PointsAdjuster $adjuster,
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        $customer = trim((string) ($args[0] ?? ''));
        $points = trim((string) ($args[1] ?? ''));
        $userId = $this->customers->findByReference($customer);

        if ($userId === null) {
            \WP_CLI::error(sprintf('Onbekende klant "%s". Gebruik: wp %s <klant-ID|e-mail> <+/-punten> --reason="..."', $customer, $this->name));

            return;
        }

        $reference = trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::REFERENCE_FLAG, ''));

        try {
            $input = LoyaltyAdjustInput::fromParts(
                $userId,
                $points,
                (string) \WP_CLI\Utils\get_flag_value($assoc, self::REASON_FLAG, ''),
                $reference !== '' ? $reference : null,
            );
        } catch (InvalidAdminActionInput $e) {
            \WP_CLI::error(sprintf('Ongeldig: %s%s.', $e->field(), $e->reason() !== '' ? ' — ' . $e->reason() : ''));

            return;
        }

        $this->perform(AdminActionKey::LoyaltyAdjust, $input, $assoc, function () use ($input): void {
            $profile = $this->customers->profile($input->userId);
            $balance = $profile->balance ?? 0;

            \WP_CLI::log(sprintf('Klant: %s (#%d)', $profile->name ?? '?', $input->userId));
            \WP_CLI::log(sprintf('Saldo: %d → %d punten (%s)', $balance, $balance + $input->delta, $input->signedDelta()));
            \WP_CLI::log(sprintf('Referentie: %s', $input->reference));

            if ($balance + $input->delta < 0) {
                \WP_CLI::warning('Het saldo zou negatief worden; de correctie wordt geweigerd.');
            }

            if ($this->adjuster->entryFor($input->reference) !== null) {
                \WP_CLI::warning('Deze referentie is al geboekt; er wordt niets dubbel geboekt.');
            }
        });
    }
}
