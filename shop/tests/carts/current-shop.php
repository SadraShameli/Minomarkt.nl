<?php

declare(strict_types=1);

use App\Core\Config\OptionsRepository;
use App\Core\EnvironmentType;
use App\Product\Product;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleMemory;
use App\ThirdParty\Bundle\PackageCart;
use App\ThirdParty\Bundle\PackageLine;
use App\ThirdParty\Checkout\TaxClass;
use App\ThirdParty\Loyalty\LedgerEntryType;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyCouponCode;
use App\ThirdParty\Loyalty\LoyaltyDiscountAmount;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\PointsCalculator;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferService;

if (!defined('WP_CLI') || !WP_CLI) {
    exit(1);
}

final class LocalShopOnly
{
    private const string LOCAL_HOST = '/(^localhost|\.test|^127\.\d+\.\d+\.\d+)$/D';

    public static function check(): void
    {
        $host = (string) wp_parse_url(home_url(), PHP_URL_HOST);
        if (!EnvironmentType::current()->isLocalDevelopment() || preg_match(self::LOCAL_HOST, $host) !== 1) {
            WP_CLI::error('This script only starts in a local shop.');
        }
    }
}

final class TemporaryData
{
    private const string OWN_TRANSACTION = '/^\s*(START\s+TRANSACTION|BEGIN|COMMIT|ROLLBACK)\s*;?\s*$/i';

    private const string ENDS_TRANSACTION = '/^\s*(ALTER|CREATE(?!\s+TEMPORARY)|DROP(?!\s+TEMPORARY)|RENAME|TRUNCATE|LOCK\s+TABLES|UNLOCK\s+TABLES|SET\s+(SESSION\s+)?autocommit)\b/i';

    private static string $connection = '';

    public static function begin(): void
    {
        global $wpdb;

        $unsafe = $wpdb->get_col("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' AND ENGINE <> 'InnoDB'");
        if ($wpdb->last_error !== '' || $unsafe !== []) {
            throw new RuntimeException('Not every table can be put back: ' . implode(', ', $unsafe));
        }

        self::$connection = self::connection();
        if ($wpdb->query('START TRANSACTION') === false) {
            throw new RuntimeException('The database gave no transaction.');
        }
        add_filter('query', self::keepOpen(...), PHP_INT_MAX);
    }

    public static function putBack(): void
    {
        global $wpdb;

        remove_all_actions('shutdown');
        remove_all_filters('query');
        $isSameConnection = self::connection() === self::$connection;
        if ($wpdb->query('ROLLBACK') === false || !$isSameConnection) {
            throw new RuntimeException('The example data may still be in the database.');
        }
    }

    public static function keepOpen(string $query): string
    {
        if (preg_match(self::ENDS_TRANSACTION, $query) === 1) {
            throw new RuntimeException('This query would keep the example data: ' . $query);
        }

        return preg_match(self::OWN_TRANSACTION, $query) === 1 ? 'DO 0' : $query;
    }

    private static function connection(): string
    {
        global $wpdb;

        return (string) $wpdb->get_var('SELECT CONNECTION_ID()');
    }
}

final class ExampleFields
{
    private static array $values = [];

    public static function set(int|string $postId, array $values): void
    {
        self::$values[(string) $postId] = [...(self::$values[(string) $postId] ?? []), ...$values];
    }

    public static function read(mixed $value, mixed $postId, array $field): mixed
    {
        return self::$values[(string) $postId][$field['name']] ?? $value;
    }
}

final class ExampleSettings
{
    private const array SHOP = [
        'woocommerce_calc_discounts_sequentially' => 'yes',
        'woocommerce_calc_taxes' => 'yes',
        'woocommerce_default_country' => 'NL',
        'woocommerce_enable_coupons' => 'yes',
        'woocommerce_price_num_decimals' => '2',
        'woocommerce_prices_include_tax' => 'yes',
        'woocommerce_tax_based_on' => 'base',
        'woocommerce_tax_display_cart' => 'incl',
        'woocommerce_tax_round_at_subtotal' => 'no',
        'woocommerce_weight_unit' => 'kg',
    ];

    public static function use(array $cart): void
    {
        foreach (self::SHOP as $name => $value) {
            WP_CLI::add_wp_hook('pre_option_' . $name, static fn (): string => $value, PHP_INT_MAX);
        }

        $points = $cart['points'];
        $welcomeCode = self::welcomeCode($cart);
        ExampleFields::set('options', [
            'loyalty_enabled' => 1,
            'loyalty_earn_rate' => $points['earnRate'],
            'loyalty_rounding' => $points['rounding'],
            'loyalty_point_value' => $points['pointValueHundredths'] / 10000,
            'loyalty_min_redeem_points' => $points['minimumPoints'],
            'loyalty_max_redeem_mode' => $points['maximumKind'],
            'loyalty_max_redeem_value' => self::maximumValue($points),
            'shopping_is_shopping_enabled' => 1,
            'shopping_deposit_mode' => $cart['depositMode'],
            'pickup_max_total_items' => 100,
            'pickup_max_total_weight_kg' => 50,
            'pickup_max_items_per_product' => 20,
            'welcome_offer_enabled' => $welcomeCode === '' ? 0 : 1,
            'welcome_offer_coupon' => $welcomeCode,
        ]);
        WP_CLI::add_wp_hook('acf/pre_load_value', ExampleFields::read(...), PHP_INT_MAX, 3);
    }

    private static function welcomeCode(array $cart): string
    {
        $welcome = array_find($cart['discounts'], static fn (array $discount): bool => $discount['welcome'] ?? false);

        return $welcome === null ? '' : ExampleCoupons::code($welcome['code']);
    }

    private static function maximumValue(array $points): float
    {
        return $points['maximumKind'] === 'fixed' ? $points['maximumValue'] / 100.0 : (float) $points['maximumValue'];
    }

    public static function check(array $cart): void
    {
        $options = OptionsRepository::instance();
        $loyalty = $options->loyalty();
        $pickup = $options->pickup();
        $points = $cart['points'];
        $isRight = $loyalty->isEnabled()
            && $loyalty->earnRate() === (float) $points['earnRate']
            && $loyalty->rounding()->value === $points['rounding']
            && $loyalty->pointValue() === $points['pointValueHundredths'] / 10000
            && $loyalty->minRedeemPoints() === $points['minimumPoints']
            && $loyalty->maxRedeemMode()->value === $points['maximumKind']
            && $loyalty->maxRedeemValue() === self::maximumValue($points)
            && $options->welcomeOffer()->isEnabled() === (self::welcomeCode($cart) !== '')
            && $options->welcomeOffer()->couponCode() === self::welcomeCode($cart)
            && $options->shopping()->isShoppingEnabled()
            && $options->shopping()->depositMode()->value === $cart['depositMode']
            && [$pickup->maxTotalItems(), $pickup->maxTotalWeightKg(), $pickup->maxItemsPerProduct()] === [100, 50, 20];
        if (!$isRight) {
            throw new RuntimeException('The settings of the example are not used. Save the settings pages of the local shop once.');
        }

        foreach ([[TaxClass::Food, 9.0], [TaxClass::High, 21.0]] as [$class, $percent]) {
            $rates = WC_Tax::get_rates($class->value);
            if (count($rates) !== 1 || (float) reset($rates)['rate'] !== $percent) {
                throw new RuntimeException(sprintf('The local shop has no single rate of %s%%.', $percent));
            }
        }
    }
}

final class ExampleCoupons
{
    private const array TYPES = [
        'per_product' => 'fixed_product',
        'percent' => 'percent',
        'amount' => 'fixed_cart',
    ];

    public static function code(string $code): string
    {
        return 'voorbeeld-' . strtolower(str_replace('_', '-', $code));
    }

    public static function make(array $discount): void
    {
        $coupon = new WC_Coupon();
        $coupon->set_code(self::code($discount['code']));
        $coupon->set_discount_type(self::TYPES[$discount['kind']]);
        $coupon->set_amount((string) ($discount['value'] / 100));
        $coupon->set_individual_use($discount['standsAlone']);
        if ($discount['minimumCents'] !== null) {
            $coupon->set_minimum_amount((string) ($discount['minimumCents'] / 100));
        }
        if ($discount['expiredYesterday']) {
            $coupon->set_date_expires(time() - DAY_IN_SECONDS);
        }
        $coupon->save();
    }
}

final class ExampleMenu
{
    private const int HIGH_RATE = 2100;

    private array $dishes = [];

    private array $packages = [];

    public function __construct(private readonly array $example)
    {
    }

    public function dish(string $key): int
    {
        return $this->dishes[$key] ??= $this->makeDish($key);
    }

    public function selections(array $line): array
    {
        $selections = [];
        foreach ($this->groupsOf($line['dish']) as $group) {
            $chosen = array_values(array_intersect($group['choices'], $line['choices']));
            if ($chosen !== []) {
                $selections[self::groupName($group)] = array_map($this->choiceSlug(...), $chosen);
            }
        }

        return $selections;
    }

    public function package(array $item): Bundle
    {
        $name = $item['package'];
        $id = $this->packages[$name] ??= $this->makePost(Bundle::POST_TYPE, 'voorbeeld-' . $name, [
            'bundle_items' => array_map(
                fn (array $content): array => ['product' => $this->dish($content['dish']), 'quantity' => $content['pieces']],
                $this->example['packages'][$name],
            ),
            'price_mode' => $item['rule'],
            'price_value' => $item['value'] / 100,
        ]);

        BundleMemory::forget();

        return Bundle::find($id) ?? throw new RuntimeException('The example package was not made.');
    }

    private function makeDish(string $key): int
    {
        $dish = $this->example['dishes'][$key];
        $change = array_find($this->example['cart']['dishChanges'], static fn (array $change): bool => $change['dish'] === $key) ?? [];
        $product = new WC_Product_Simple();
        $product->set_name($dish['name']);
        $product->set_status('publish');
        $product->set_regular_price((string) ($dish['priceCents'] / 100));
        if (isset($change['offerCents'])) {
            $product->set_sale_price((string) ($change['offerCents'] / 100));
        }
        if (isset($change['weightGrams'])) {
            $product->set_weight((string) ($change['weightGrams'] / 1000));
        }
        $product->set_tax_class($dish['vatRate'] === self::HIGH_RATE ? TaxClass::High->value : TaxClass::Food->value);
        $id = $product->save();

        $fields = [
            Product::FIELD_DEPOSIT_CLASS => $dish['depositCents'] > 0 ? 'small' : 'none',
            Product::FIELD_OPTION_GROUP_BINDINGS => array_map(
                fn (array $group): array => $this->binding($group, $change['choicePrices'] ?? []),
                $this->groupsOf($key),
            ),
        ];
        if ($dish['preorderDay'] !== null) {
            $day = new DateTimeImmutable($dish['preorderDay'] . ' next week', wp_timezone());
            $until = $change['orderTimePassed'] ?? false ? '-1 hour' : '+1 hour';
            $fields[Product::FIELD_PREORDER_PICKUP_DATE] = $day->format('Ymd');
            $fields[Product::FIELD_PREORDER_ORDER_UNTIL] = (new DateTimeImmutable($until, wp_timezone()))->format('Y-m-d H:i:s');
        }
        ExampleFields::set($id, $fields);
        ProductOptions::registry()->invalidate($id);

        return $id;
    }

    private function binding(array $group, array $ownPrices): array
    {
        $id = $this->makePost('mino_option_group', self::groupName($group), [
            'title' => $group['name'],
            'selection_type' => $group['required'] ? 'single' : 'multi',
            'is_required' => $group['required'],
            'options' => array_map(fn (string $choice): array => [
                'label' => $this->example['choices'][$choice]['name'],
                'price_delta' => $this->example['choices'][$choice]['priceCents'] / 100,
                'available' => true,
            ], $group['choices']),
        ]);

        return [
            'group' => $id,
            'overrides' => array_map(fn (array $price): array => [
                'option_slug' => $this->choiceSlug($price['choice']),
                'price_delta_override' => $price['priceCents'] / 100,
            ], array_values(array_filter(
                $ownPrices,
                static fn (array $price): bool => in_array($price['choice'], $group['choices'], true),
            ))),
        ];
    }

    private function makePost(string $type, string $name, array $fields): int
    {
        $id = wp_insert_post([
            'post_type' => $type,
            'post_status' => 'publish',
            'post_name' => $name,
            'post_title' => $name,
        ], true);
        if ($id instanceof WP_Error) {
            throw new RuntimeException($id->get_error_message());
        }
        ExampleFields::set($id, $fields);

        return $id;
    }

    private function groupsOf(string $dish): array
    {
        return array_values(array_filter(
            $this->example['choiceGroups'],
            static fn (array $group): bool => $group['dish'] === $dish,
        ));
    }

    private function choiceSlug(string $choice): string
    {
        return sanitize_title($this->example['choices'][$choice]['name']);
    }

    private static function groupName(array $group): string
    {
        return 'voorbeeld-' . sanitize_title($group['name']);
    }
}

final class ExampleCart
{
    private const string REMEMBERED_OFFER = 'mino_welcome_offer';

    private readonly WC_Cart $cart;

    private readonly ExampleMenu $menu;

    private bool $isRefused = false;

    private int $lines = 0;

    public function __construct(private readonly array $example)
    {
        wc_load_cart();
        $this->cart = WC()->cart;
        $this->menu = new ExampleMenu($example);
    }

    public function read(): array
    {
        $cart = $this->example['cart'];
        $this->cart->empty_cart();
        $this->signIn($cart['discounts']);
        foreach ($cart['discounts'] as $discount) {
            if ($discount['kind'] !== 'points') {
                ExampleCoupons::make($discount);
            }
        }

        foreach ([...$cart['items'], ...$cart['removed']] as $item) {
            if (!$this->add($item)) {
                throw new RuntimeException('A dish of the example was refused: ' . $this->notices());
            }
        }
        $this->cart->calculate_totals();
        foreach ($cart['discounts'] as $discount) {
            $this->addDiscount($discount);
        }
        foreach ($cart['removed'] as $line) {
            $this->remove($line);
        }
        if ($cart['tried'] !== []) {
            $this->try($cart['tried']);
        }
        if ($cart['earlierOrder'] !== null) {
            $this->checkFirstOrder($cart['person'], $cart['earlierOrder']);
        }
        $this->cart->calculate_totals();

        return $this->amounts();
    }

    private function signIn(array $discounts): void
    {
        $points = array_find($discounts, static fn (array $discount): bool => $discount['kind'] === 'points');
        if ($points === null) {
            wp_set_current_user(0);

            return;
        }

        $userId = wp_insert_user([
            'user_login' => 'voorbeeld-' . wp_generate_uuid4(),
            'user_email' => wp_generate_uuid4() . '@example.test',
            'user_pass' => wp_generate_password(32),
            'role' => 'customer',
        ]);
        if ($userId instanceof WP_Error) {
            throw new RuntimeException($userId->get_error_message());
        }
        LoyaltyAccount::withLock($userId, static function (LoyaltyAccount $account) use ($points): void {
            $account->append(new LoyaltyEntry(LedgerEntryType::ManualAdjustment, $points['points'], 0, current_time('mysql'), null));
        });
        wp_set_current_user($userId);
    }

    private function add(array $item): bool
    {
        if (isset($item['package'])) {
            $bundle = $this->menu->package($item);

            return array_all($item['copies'], fn (array $copy): bool => (new PackageCart($this->cart))->add($bundle, array_map(
                fn (array $line): PackageLine => new PackageLine($this->menu->dish($line['dish']), $line['pieces'], $this->menu->selections($line)),
                $copy,
            ), 1) === null);
        }

        $dish = $this->menu->dish($item['dish']);
        $_POST[ProductOptionsPipeline::POST_KEY] = $this->menu->selections($item);

        return apply_filters('woocommerce_add_to_cart_validation', true, $dish, $item['pieces'])
            && is_string($this->cart->add_to_cart($dish, $item['pieces'], 0, [], ['voorbeeld' => ++$this->lines]));
    }

    private function addDiscount(array $discount): void
    {
        if ($discount['kind'] === 'points') {
            $isAdded = $this->cart->apply_coupon($this->pointsCode());
        } elseif ($discount['welcome']) {
            WC()->session->set(self::REMEMBERED_OFFER, ExampleCoupons::code($discount['code']));
            (new WelcomeOfferService())->applyRemembered();
            $isAdded = true;
        } else {
            $isAdded = $this->cart->apply_coupon(ExampleCoupons::code($discount['code']));
        }
        $this->isRefused = $this->isRefused || !$isAdded;
        $this->cart->calculate_totals();
    }

    private function remove(array $line): void
    {
        $dish = $this->menu->dish($line['dish']);
        $key = array_find_key($this->cart->get_cart(), static fn (array $item): bool => $item['product_id'] === $dish);
        if ($key === null || !$this->cart->remove_cart_item($key)) {
            throw new RuntimeException('A dish of the example could not be removed.');
        }
        $this->cart->calculate_totals();
        do_action('woocommerce_check_cart_items');
    }

    private function try(array $items): void
    {
        $before = $this->cart->get_cart();
        wc_clear_notices();
        $isAdded = array_all($items, $this->add(...));
        if ($isAdded) {
            wc_clear_notices();
            do_action('woocommerce_check_cart_items');
        }
        $this->isRefused = !$isAdded || wc_notice_count('error') > 0;
        if ($this->isRefused) {
            array_map($this->cart->remove_cart_item(...), array_keys(array_diff_key($this->cart->get_cart(), $before)));
        }
    }

    private function checkFirstOrder(array $person, array $earlier): void
    {
        $order = new WC_Order();
        $order->set_object_read(false);
        $order->set_status('completed');
        $order->set_object_read(true);
        $order->set_billing_email($earlier['email']);
        $order->set_billing_phone($earlier['phone']);
        $order->set_date_paid(time() - DAY_IN_SECONDS);
        $order->save();

        $errors = new WP_Error();
        (new WelcomeOfferService())->guardFirstOrder([
            'billing_email' => $person['email'],
            'billing_phone' => $person['phone'],
        ], $errors);
        $this->isRefused = $errors->has_errors();
    }

    private function amounts(): array
    {
        $lines = [];
        $vat = [];
        foreach ($this->cart->get_cart() as $item) {
            $lines[] = [
                'grossCents' => self::cents($item['line_subtotal'] + array_sum($item['line_tax_data']['subtotal'])),
                'beforePackageCents' => self::cents($item['line_total'] + array_sum($item['line_tax_data']['total'])),
            ];
            foreach (WC_Tax::get_rates($item['data']->get_tax_class()) as $rate) {
                $vat[self::cents($rate['rate'])] = 0.0;
            }
        }
        foreach ([$this->cart->get_cart_contents_taxes(), $this->cart->get_fee_taxes()] as $taxes) {
            foreach ($taxes as $rateId => $amount) {
                $rate = self::cents(WC_Tax::_get_tax_rate((int) $rateId)['tax_rate']);
                $vat[$rate] = ($vat[$rate] ?? 0.0) + (float) $amount;
            }
        }
        $packageFees = array_filter($this->cart->get_fees(), static fn (object $fee): bool => $fee->total < 0);
        $pointsCents = $this->discountCents($this->pointsCode());
        $loyalty = OptionsRepository::instance()->loyalty();

        return [
            'number' => $this->example['cart']['number'],
            'refused' => $this->isRefused,
            'lines' => $lines,
            'coupons' => $this->coupons(),
            'vat' => array_map(
                static fn (int $rate, float $amount): array => ['vatRate' => $rate, 'vatCents' => self::cents($amount)],
                array_keys($vat),
                array_values($vat),
            ),
            'goodsCents' => array_sum(array_column($lines, 'grossCents')),
            'pointsCents' => $pointsCents,
            'pointsSpent' => LoyaltyDiscountAmount::pointsForAmount($pointsCents / 100, $loyalty->pointValue()),
            'packageCents' => -self::cents(array_sum(array_map(static fn (object $fee): float => (float) $fee->total + (float) $fee->tax, $packageFees))),
            'depositCents' => self::cents(DepositFee::cartDepositTotal($this->cart)),
            'totalCents' => self::cents($this->cart->get_total('edit')),
            'pointsEarned' => (new PointsCalculator($loyalty))->forCart($this->cart),
        ];
    }

    private function coupons(): array
    {
        $coupons = [];
        foreach ($this->example['cart']['discounts'] as $discount) {
            if ($discount['kind'] !== 'points' && $this->cart->has_discount(ExampleCoupons::code($discount['code']))) {
                $coupons[] = [
                    'code' => $discount['code'],
                    'cents' => $this->discountCents(ExampleCoupons::code($discount['code'])),
                ];
            }
        }

        return $coupons;
    }

    private function discountCents(string $code): int
    {
        return self::cents($this->cart->get_coupon_discount_amount($code) + $this->cart->get_coupon_discount_tax_amount($code));
    }

    private function pointsCode(): string
    {
        return LoyaltyCouponCode::forUser(get_current_user_id())->value;
    }

    private function notices(): string
    {
        return implode(' ', array_column(wc_get_notices('error'), 'notice'));
    }

    private static function cents(int|float|string $euros): int
    {
        return (int) round((float) $euros * 100);
    }
}

final class CurrentShopCommand
{
    public const string EXAMPLE = 'EXAMPLE_CART';

    private const string RESULT = 'EXAMPLE_RESULT:';

    public function read(): void
    {
        LocalShopOnly::check();
        $examples = json_decode((string) stream_get_contents(STDIN), true, flags: JSON_THROW_ON_ERROR);
        $carts = $examples['carts'];
        unset($examples['carts']);

        $readings = [];
        foreach ($carts as $cart) {
            putenv(self::EXAMPLE . '=' . json_encode([...$examples, 'cart' => $cart], JSON_THROW_ON_ERROR));
            $run = WP_CLI::launch_self('example-carts one', [], ['require' => __FILE__], false, true);
            $start = strrpos($run->stdout, self::RESULT);
            if ($run->return_code !== 0 || $start === false) {
                WP_CLI::error(sprintf('Cart %d: %s', $cart['number'], trim($run->stderr . $run->stdout)));
            }
            $readings[] = json_decode(substr($run->stdout, $start + strlen(self::RESULT)), true, flags: JSON_THROW_ON_ERROR);
            fwrite(STDERR, sprintf("Cart %d read\n", $cart['number']));
        }

        fwrite(STDOUT, json_encode($readings, JSON_THROW_ON_ERROR) . "\n");
    }

    public function one(): void
    {
        LocalShopOnly::check();
        $example = self::example() ?? throw new RuntimeException('Start "example-carts read".');
        TemporaryData::begin();
        try {
            ExampleSettings::check($example['cart']);
            $reading = (new ExampleCart($example))->read();
        } finally {
            TemporaryData::putBack();
        }

        fwrite(STDOUT, self::RESULT . json_encode($reading, JSON_THROW_ON_ERROR) . "\n");
    }

    public static function example(): ?array
    {
        $example = getenv(self::EXAMPLE);

        return is_string($example) && $example !== '' ? json_decode($example, true, flags: JSON_THROW_ON_ERROR) : null;
    }
}

putenv('WP_REDIS_DISABLED=1');

$example = CurrentShopCommand::example();
if ($example !== null) {
    ExampleSettings::use($example['cart']);
    WP_CLI::add_wp_hook('pre_wp_mail', '__return_false', PHP_INT_MAX);
    WP_CLI::add_wp_hook(
        'pre_http_request',
        static fn (): WP_Error => new WP_Error('example_carts', 'The example carts send nothing.'),
        PHP_INT_MAX,
    );
    WP_CLI::add_wp_hook('woocommerce_session_handler', static function (): string {
        $session = new class () extends WC_Session {
            public function has_session(): bool
            {
                return true;
            }

            public function set_customer_session_cookie(bool $set): void
            {
            }

            public function get_session_cookie(): false
            {
                return false;
            }

            public function get_session_data(): array
            {
                return $this->_data;
            }
        };

        return $session::class;
    }, PHP_INT_MAX);
}

WP_CLI::add_command('example-carts', CurrentShopCommand::class);
