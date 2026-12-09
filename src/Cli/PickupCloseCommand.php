<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\Pickup\PickupCloseInput;
use App\Admin\Screen\OrderLines;
use App\Order\Order;
use App\Order\PickupClosureRepository;

final class PickupCloseCommand extends AdminActionCommand
{
    private const DATE_FLAG = 'date';

    private const REASON_FLAG = 'reason';

    protected string $name = 'mino pickup close';

    protected string $shortDesc = 'Sluit afhalen op een datum (--date=2026-12-24 [--reason=]). Altijd met --user=<login>: eerst --dry-run, dan --confirm. Klanten krijgen geen bericht.';

    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly PickupClosureRepository $closures,
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        try {
            $input = PickupCloseInput::parse(
                (string) \WP_CLI\Utils\get_flag_value($assoc, self::DATE_FLAG, ''),
                (string) \WP_CLI\Utils\get_flag_value($assoc, self::REASON_FLAG, ''),
            );
        } catch (InvalidAdminActionInput) {
            \WP_CLI::error('Geef een geldige datum van vandaag of later, bijv. --date=2026-12-24, --date=morgen of --date=24-12.');

            return;
        }

        $this->perform(AdminActionKey::PickupClose, $input, $assoc, function () use ($input): void {
            if ($this->closures->isClosed($input->date)) {
                \WP_CLI::log('Deze datum is al gesloten; er verandert niets.');

                return;
            }

            $booked = $this->closures->bookedOrdersFor($input->date);
            \WP_CLI::log(sprintf('Al geboekt voor deze datum: %d', count($booked)));
            foreach ($booked as $order) {
                \WP_CLI::log('  ' . ScreenTextRenderer::line(OrderLines::listLine(Order::from($order))));
            }
            \WP_CLI::log('Klanten krijgen géén bericht: neem zelf contact op met geboekte klanten.');
        });
    }
}
