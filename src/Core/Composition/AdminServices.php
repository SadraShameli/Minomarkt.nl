<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\Forms\FormAssignees;
use App\Admin\Audit\AuditLogQuery;
use App\Admin\Audit\PostTypeAuditLogWriter;
use App\Analytics\AnalyticsDigest;
use App\Analytics\AnalyticsSource;
use App\Analytics\OrderAnalytics;
use App\Admin\Screen\AnalyticsReportScreen;
use App\Admin\Screen\EveningReportScreen;
use App\Admin\Screen\MorningReportScreen;
use App\Customer\CustomerDirectory;
use App\Customer\Points\PointsAdjuster;
use App\Order\OrderStatsCompiler;
use App\Order\PickupClosureRepository;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilitySwitch;
use App\Product\DepositAuditQuery;
use App\Product\PreorderCatalog;
use App\ThirdParty\GravityForms\FormEntryQuery;
use App\ThirdParty\Notifications\Chat\ChatPlatformModule;
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;
use App\ThirdParty\Notifications\Chat\DailyDigest;
use App\ThirdParty\Notifications\Notifications;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Woo\CouponManager;

final readonly class AdminServices
{
    public AdminActionExecutor $executor;

    public OrderStatsCompiler $stats;

    public AvailabilityCatalog $availability;

    public AvailabilitySwitch $availabilitySwitch;

    public SlotEngine $slots;

    public PickupClosureRepository $closures;

    public CouponManager $coupons;

    public CustomerDirectory $customers;

    public PointsAdjuster $adjuster;

    public PreorderCatalog $preorders;

    public DepositAuditQuery $deposits;

    public AuditLogQuery $auditLog;

    public FormEntryQuery $formEntries;

    public FormAssignees $formAssignees;

    public MorningReportScreen $morning;

    public EveningReportScreen $evening;

    public AnalyticsReportScreen $analytics;

    public DailyDigest $digest;

    /** @var list<ChatWebhookRegistrar> */
    public array $registrars;

    /**
     * @param \Closure(): list<AnalyticsSource> $googleSources
     */
    public function __construct(public Notifications $notifications, \Closure $googleSources)
    {
        $this->executor = new AdminActionExecutor(new PostTypeAuditLogWriter(), $this->notifications->chatNotifications);
        $this->stats = new OrderStatsCompiler();
        $this->availability = new AvailabilityCatalog();
        $this->availabilitySwitch = new AvailabilitySwitch($this->availability);
        $this->slots = new SlotEngine();
        $this->closures = new PickupClosureRepository();
        $this->coupons = new CouponManager();
        $this->customers = new CustomerDirectory();
        $this->adjuster = new PointsAdjuster();
        $this->preorders = new PreorderCatalog();
        $this->deposits = new DepositAuditQuery();
        $this->auditLog = new AuditLogQuery();
        $this->formEntries = new FormEntryQuery();
        $this->formAssignees = new FormAssignees($this->notifications->administrators);
        $this->morning = new MorningReportScreen($this->stats, $this->availability, $this->slots);
        $this->evening = new EveningReportScreen($this->stats);
        $stats = $this->stats;
        $this->analytics = new AnalyticsReportScreen(static fn (): AnalyticsDigest => new AnalyticsDigest([new OrderAnalytics($stats), ...$googleSources()]));
        $this->digest = new DailyDigest($this->notifications->chatNotifications, $this->morning, $this->evening, $this->analytics);
        $this->registrars = array_map(static fn (ChatPlatformModule $module): ChatWebhookRegistrar => $module->webhookRegistrar(), $this->notifications->chatPlatforms);
    }
}
