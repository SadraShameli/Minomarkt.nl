<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\Coupon\CouponCreateInput;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Interaction\CouponChatForm;
use App\Admin\Interaction\FormField;
use App\Admin\Screen\CouponLines;
use App\Admin\Screen\ScreenRoute;
use App\ThirdParty\Woo\CouponManager;
use App\ThirdParty\Woo\CouponType;

final class CouponCommand extends AdminActionCommand
{
    private const LIST = 'list';

    private const CREATE = 'create';

    private const CODE_FLAG = 'code';

    private const TYPE_FLAG = 'type';

    private const AMOUNT_FLAG = 'amount';

    private const USAGE_LIMIT_FLAG = 'usage-limit';

    private const EXPIRES_FLAG = 'expires';

    private const MINIMUM_FLAG = 'minimum';

    private const PERCENT_SUFFIX = '%';

    protected string $name = 'mino coupon';

    protected string $shortDesc = 'Kortingscodes: "list", of "create --code=ZOMER10 --type=percent|fixed --amount=10 [--usage-limit=100] [--expires=2026-12-31] [--minimum=15]". Altijd met --user=<login>: eerst --dry-run, dan --confirm.';

    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly ScreenPrinter $screens,
        private readonly CouponManager $coupons,
        private readonly CouponChatForm $form = new CouponChatForm(),
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        $mode = $args[0] ?? self::LIST;

        if ($mode === self::LIST) {
            $this->screens->show(ScreenRoute::Coupons, '', $assoc);

            return;
        }

        if ($mode !== self::CREATE) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s | %s --code= --type=percent|fixed --amount= [...]', $this->name, self::LIST, self::CREATE));

            return;
        }

        $input = $this->input($assoc);
        if ($input === null) {
            return;
        }

        $this->perform(AdminActionKey::CouponCreate, $input, $assoc, function () use ($input): void {
            \WP_CLI::log(sprintf('Code: %s', $input->code));
            \WP_CLI::log(sprintf('Korting: %s (%s)', CouponLines::discount($input->type, $input->amount), $input->type->label()));
            \WP_CLI::log(ucfirst(CouponLines::usage($input->usageLimit)));
            \WP_CLI::log(ucfirst(CouponLines::validity($input->validUntil)));
            \WP_CLI::log(ucfirst(CouponLines::minimum($input->minimumSpend)));

            if ($this->coupons->exists($input->code)) {
                \WP_CLI::warning(sprintf('Kortingscode %s bestaat al; aanmaken wordt geweigerd.', $input->code));
            }
        });
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    private function input(array $assoc): ?CouponCreateInput
    {
        $type = self::type((string) \WP_CLI\Utils\get_flag_value($assoc, self::TYPE_FLAG, ''));
        if ($type === null) {
            \WP_CLI::error('Geef --type=percent of --type=fixed.');

            return null;
        }

        $amount = rtrim(trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::AMOUNT_FLAG, '')), self::PERCENT_SUFFIX);
        $submission = $this->form->build()->submit([
            CouponChatForm::CODE => (string) \WP_CLI\Utils\get_flag_value($assoc, self::CODE_FLAG, ''),
            CouponChatForm::DISCOUNT => $amount !== '' && $type === CouponType::Percentage ? $amount . self::PERCENT_SUFFIX : $amount,
            CouponChatForm::USAGE_LIMIT => (string) \WP_CLI\Utils\get_flag_value($assoc, self::USAGE_LIMIT_FLAG, ''),
            CouponChatForm::VALID_UNTIL => (string) \WP_CLI\Utils\get_flag_value($assoc, self::EXPIRES_FLAG, ''),
            CouponChatForm::MINIMUM_SPEND => (string) \WP_CLI\Utils\get_flag_value($assoc, self::MINIMUM_FLAG, ''),
        ]);

        if ($submission instanceof FormField) {
            \WP_CLI::error(sprintf('Ongeldig: %s (%s).', $submission->label, $submission->hint()));

            return null;
        }

        try {
            return CouponCreateInput::fromForm($submission);
        } catch (InvalidAdminActionInput $e) {
            \WP_CLI::error(sprintf('Ongeldig: %s%s.', $e->field(), $e->reason() !== '' ? ' — ' . $e->reason() : ''));

            return null;
        }
    }

    private static function type(string $value): ?CouponType
    {
        return match (strtolower(trim($value))) {
            'percent', 'percentage', 'procent' => CouponType::Percentage,
            'fixed', 'fixed_cart', 'vast' => CouponType::Fixed,
            default => null,
        };
    }
}
