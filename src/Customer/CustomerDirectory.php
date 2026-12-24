<?php

declare(strict_types=1);

namespace App\Customer;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostType;
use App\Order\Order;
use App\Order\OrderSearch;
use App\Order\OrderStatus;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\LoyaltyAllocationMismatch;
use App\ThirdParty\Loyalty\LoyaltyExpiry;
use App\ThirdParty\Loyalty\PendingOrderPoints;
use App\ThirdParty\Loyalty\PendingPoints;
use App\ThirdParty\Notifications\Sms\PhoneNumber;
use Automattic\WooCommerce\Utilities\OrderUtil;

final readonly class CustomerDirectory
{
    public const MAX_RESULTS = 24;

    private const MIN_TERM_LENGTH = 2;

    private const MIN_PHONE_DIGITS = 6;

    private const COUNTRY_PREFIX = '31';

    private const PHONE_TERM_PATTERN = '/^\+?[\d\s\-()]+$/';

    private const ORDER_CANDIDATES = 50;

    private const CUSTOMER_ROLE = 'customer';

    private const REGISTERED_KEY = 'u';

    private const GUEST_KEY = 'g';

    /** @var list<string> */
    private const NAME_META = ['first_name', 'last_name', 'billing_first_name', 'billing_last_name'];

    private const PHONE_META = 'billing_phone';

    private const string LEGACY_ORDER_QUERY_FILTER = 'woocommerce_order_data_store_cpt_get_orders_query';

    private const string LEGACY_GUEST_PHONE_QUERY = 'mino_guest_phone';

    public function accounts(int $page, int $perPage): CustomerAccountPage
    {
        $page = max(0, $page);
        $perPage = max(1, $perPage);
        $query = new \WP_User_Query([
            'role__in' => [self::CUSTOMER_ROLE],
            'fields' => 'all',
            'number' => $perPage,
            'offset' => $page * $perPage,
            'orderby' => ['registered' => 'DESC', 'ID' => 'DESC'],
            'count_total' => true,
        ]);
        $totalPages = max(1, (int) ceil($query->get_total() / $perPage));
        if ($page >= $totalPages) {
            return $this->accounts($totalPages - 1, $perPage);
        }

        $accounts = [];
        foreach ($query->get_results() as $user) {
            if ($user instanceof \WP_User && $user->ID > 0) {
                $id = $user->ID;
                $name = self::nameOf($user);
                $accounts[] = new CustomerAccount($id, is_email($name) === false ? $name : '', (new Customer($id))->memberSince());
            }
        }

        return new CustomerAccountPage($accounts, $page, $totalPages);
    }

    /**
     * @return list<CustomerMatch>
     */
    public function search(string $term, int $limit = self::MAX_RESULTS): array
    {
        $term = trim((string) preg_replace('/\s+/u', ' ', $term));
        if (mb_strlen($term) < self::MIN_TERM_LENGTH) {
            return [];
        }

        $matches = [];
        foreach ($this->userIds($term, $limit) as $userId) {
            $matches[self::REGISTERED_KEY . $userId] ??= $this->registered($userId);
        }

        foreach (OrderSearch::find($term, self::ORDER_CANDIDATES) as $order) {
            $userId = (int) $order->wc()->get_customer_id();
            if ($userId > 0) {
                $matches[self::REGISTERED_KEY . $userId] ??= $this->registered($userId);

                continue;
            }

            $email = self::guestEmail($order);
            $phone = PhoneNumber::fromInput($order->billingPhone());
            $key = $email !== '' ? $email : ($phone?->e164() ?? (string) $order->id());
            $matches[self::GUEST_KEY . $key] ??= $this->guest($order);
        }

        return array_slice(array_values(array_filter($matches)), 0, max(1, $limit));
    }

    public function profile(int $userId): ?CustomerProfile
    {
        $user = $userId > 0 ? get_userdata($userId) : false;
        if (!$user instanceof \WP_User) {
            return null;
        }

        $customer = new Customer($userId);
        $orders = $this->orderHistory($userId, 0, 1);
        $loyalty = OptionsRepository::instance()->loyalty();
        $account = LoyaltyAccount::loadFor($userId);
        $pending = array_sum(array_map(static fn (PendingOrderPoints $item): int => $item->points, PendingPoints::forUser($userId)));

        $expiryAvailable = true;
        try {
            $expiry = LoyaltyExpiry::preview($account, $loyalty);
        } catch (LoyaltyAllocationMismatch $error) {
            $expiry = null;
            $expiryAvailable = false;
            error_log($error->getMessage());
        }

        return new CustomerProfile(
            userId: $userId,
            name: self::nameOf($user),
            email: (string) $user->user_email,
            phone: $customer->billingAddress()->phone,
            memberSince: $customer->memberSince(),
            orderCount: $orders->total,
            lastOrder: $orders->orders[0] ?? null,
            loyaltyEnabled: $loyalty->isEnabled(),
            balance: $account->balance(),
            pendingPoints: $pending,
            pointEntries: array_values(array_reverse($account->entries())),
            nextExpiry: $expiry,
            expiryAvailable: $expiryAvailable,
        );
    }

    public function findByReference(string $reference): ?int
    {
        $reference = trim(ltrim(trim($reference), '#'));
        if ($reference === '') {
            return null;
        }

        $user = ctype_digit($reference) ? get_userdata((int) $reference) : get_user_by('email', $reference);

        return $user instanceof \WP_User ? (int) $user->ID : null;
    }

    /**
     * @return list<int>
     */
    private function userIds(string $term, int $limit): array
    {
        $byColumn = new \WP_User_Query([
            'role__in' => [self::CUSTOMER_ROLE],
            'search' => '*' . $term . '*',
            'search_columns' => ['user_login', 'user_email', 'display_name'],
            'number' => $limit,
            'fields' => 'ID',
            'orderby' => 'registered',
            'order' => 'DESC',
            'count_total' => false,
        ]);

        $metaQuery = ['relation' => 'OR'];
        foreach (self::NAME_META as $key) {
            $metaQuery[] = ['key' => $key, 'value' => $term, 'compare' => 'LIKE'];
        }

        $digits = self::phoneDigits($term);
        if ($digits !== null) {
            $metaQuery[] = ['key' => self::PHONE_META, 'value' => $digits, 'compare' => 'LIKE'];
        }

        $byMeta = new \WP_User_Query([
            'role__in' => [self::CUSTOMER_ROLE],
            'meta_query' => $metaQuery,
            'number' => $limit,
            'fields' => 'ID',
            'orderby' => 'registered',
            'order' => 'DESC',
            'count_total' => false,
        ]);

        $ids = [];
        foreach ([...$byColumn->get_results(), ...$byMeta->get_results()] as $id) {
            $ids[(int) $id] = true;
        }

        return array_keys($ids);
    }

    private function registered(int $userId): ?CustomerMatch
    {
        $user = get_userdata($userId);
        if (!$user instanceof \WP_User) {
            return null;
        }

        return new CustomerMatch(
            userId: $userId,
            name: self::nameOf($user),
            email: (string) $user->user_email,
            phone: BillingAddress::fromUserMeta($userId)->phone,
            orderCount: $this->orderHistory($userId, 0, 1)->total,
        );
    }

    public function orderHistory(int $userId, int $page, int $perPage): CustomerOrderPage
    {
        return $userId > 0
            ? self::orderPage(['customer_id' => $userId], $page, $perPage)
            : new CustomerOrderPage([], 0, 0);
    }

    public function guestOrderHistory(Order $anchor, int $page, int $perPage): CustomerOrderPage
    {
        if ((int) $anchor->wc()->get_customer_id() !== 0) {
            return new CustomerOrderPage([], 0, 0);
        }

        $email = self::guestEmail($anchor);
        if ($email !== '') {
            return self::orderPage(['customer_id' => 0, 'billing_email' => $email], $page, $perPage);
        }

        $phone = PhoneNumber::fromInput($anchor->billingPhone());
        if ($phone === null) {
            return new CustomerOrderPage([$anchor], 0, 1);
        }

        return OrderUtil::custom_orders_table_usage_is_enabled()
            ? self::orderPage([
                'customer_id' => 0,
                'field_query' => [
                    ['field' => 'billing_phone', 'value' => $phone->matchingPattern(), 'compare' => 'REGEXP'],
                    ['relation' => 'OR', ['field' => 'billing_email', 'value' => ''], ['field' => 'billing_email', 'compare' => 'NOT EXISTS']],
                ],
            ], $page, $perPage)
            : self::legacyGuestPhonePage($phone, $page, $perPage);
    }

    private function guest(Order $order): CustomerMatch
    {
        return new CustomerMatch(
            userId: 0,
            name: trim(html_entity_decode(wp_strip_all_tags($order->customerName()), ENT_QUOTES | ENT_HTML5, 'UTF-8')),
            email: self::guestEmail($order),
            phone: $order->billingPhone(),
            orderCount: $this->guestOrderHistory($order, 0, 1)->total,
            guestOrderId: $order->id(),
        );
    }

    private static function guestEmail(Order $order): string
    {
        return strtolower(trim((string) $order->wc()->get_billing_email()));
    }

    private static function legacyGuestPhonePage(PhoneNumber $phone, int $page, int $perPage): CustomerOrderPage
    {
        $filter = static function (array $args, array $query) use ($phone): array {
            if (($query[self::LEGACY_GUEST_PHONE_QUERY] ?? null) === $phone->e164()) {
                $args['meta_query'][] = ['key' => '_billing_phone', 'value' => $phone->matchingPattern(), 'compare' => 'REGEXP'];
                $args['meta_query'][] = ['relation' => 'OR', ['key' => '_billing_email', 'value' => ''], ['key' => '_billing_email', 'compare' => 'NOT EXISTS']];
            }

            return $args;
        };

        add_filter(self::LEGACY_ORDER_QUERY_FILTER, $filter, 10, 2);
        try {
            return self::orderPage(['customer_id' => 0, self::LEGACY_GUEST_PHONE_QUERY => $phone->e164()], $page, $perPage);
        } finally {
            remove_filter(self::LEGACY_ORDER_QUERY_FILTER, $filter);
        }
    }

    /**
     * @param array<string, int|string|array<int, array<int|string, array<string, string>|string>>> $criteria
     */
    private static function orderPage(array $criteria, int $page, int $perPage): CustomerOrderPage
    {
        $page = max(0, $page);
        $result = wc_get_orders($criteria + [
            'type' => PostType::Order->value,
            'status' => OrderStatus::reportableValues(),
            'orderby' => 'date',
            'order' => 'DESC',
            'limit' => max(1, $perPage),
            'page' => $page + 1,
            'paginate' => true,
        ]);
        if (!$result instanceof \stdClass) {
            return new CustomerOrderPage([], 0, 0);
        }

        $lastPage = max(0, (int) $result->max_num_pages - 1);
        if ($page > $lastPage) {
            return self::orderPage($criteria, $lastPage, $perPage);
        }

        $orders = [];
        foreach ($result->orders as $order) {
            if ($order instanceof \WC_Order) {
                $orders[] = Order::from($order);
            }
        }

        return new CustomerOrderPage($orders, $page, (int) $result->total);
    }

    private static function nameOf(\WP_User $user): string
    {
        $full = trim(sprintf('%s %s', (string) $user->first_name, (string) $user->last_name));

        return $full !== '' ? $full : (string) $user->display_name;
    }

    private static function phoneDigits(string $term): ?string
    {
        if (preg_match(self::PHONE_TERM_PATTERN, $term) !== 1) {
            return null;
        }

        $digits = (string) preg_replace('/\D/', '', $term);
        if (str_starts_with($term, '+') && str_starts_with($digits, self::COUNTRY_PREFIX)) {
            $digits = substr($digits, strlen(self::COUNTRY_PREFIX));
        }

        $digits = ltrim($digits, '0');

        return strlen($digits) >= self::MIN_PHONE_DIGITS ? $digits : null;
    }
}
