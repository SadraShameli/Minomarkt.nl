<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class GravityFormsLoader implements Bootable
{
    private const RESULT_TTL = 30;

    private readonly string $formsDir;

    public function __construct()
    {
        $this->formsDir = rtrim(get_stylesheet_directory() . '/gravityforms', '/\\') . DIRECTORY_SEPARATOR;
    }

    public function boot(): void
    {
        if (!class_exists(\GFAPI::class)) {
            return;
        }

        add_action('admin_menu', [$this, 'addAdminMenu'], 15);
        add_action('admin_init', [$this, 'handleFormSubmission']);
    }

    public function addAdminMenu(): void
    {
        add_submenu_page(
            'gf_edit_forms',
            'Gravity Forms Sync',
            'Forms Sync',
            'gform_full_access',
            'gravity-forms-sync',
            [$this, 'renderAdminPage'],
        );
    }

    public function handleFormSubmission(): void
    {
        if (wp_doing_ajax() || wp_doing_cron() || (defined('REST_REQUEST') && REST_REQUEST)) {
            return;
        }

        $page = $_GET['page'] ?? '';
        if (!is_string($page) || $page !== 'gravity-forms-sync') {
            return;
        }

        $nonce = $_POST['gf_sync_nonce'] ?? '';
        if (!is_string($nonce) || !wp_verify_nonce(sanitize_text_field(wp_unslash($nonce)), 'gf_sync_action')) {
            return;
        }

        if (!current_user_can('gform_full_access')) {
            return;
        }

        $rawAction = $_POST['gf_action'] ?? '';
        $action = is_string($rawAction) ? GravityFormsSyncAction::tryFrom($rawAction) : null;
        if ($action === null) {
            return;
        }

        $rawMapping = $_POST['gf_mapping'] ?? [];
        $mapping = is_array($rawMapping) ? $this->parseMapping($rawMapping) : [];

        if (function_exists('set_time_limit')) {
            @set_time_limit(0);
        }

        $result = $this->syncForms($action === GravityFormsSyncAction::Sync, $mapping);

        Cache::for(CacheGroup::FlashNotice, self::RESULT_TTL)->set($this->resultCacheKey(), $result);

        wp_safe_redirect(add_query_arg('page', 'gravity-forms-sync', admin_url('admin.php')));
        exit;
    }

    public function renderAdminPage(): void
    {
        $store = Cache::for(CacheGroup::FlashNotice);
        $key = $this->resultCacheKey();
        $result = $store->get($key);
        $store->delete($key);

        $stats = $this->formStatistics();

        $totalForms = array_sum(array_map(static fn (array $f): int => count($f['forms']), $stats['files']));

        ?>
        <div class="wrap">
            <h1>Gravity Forms Sync</h1>
            <p>Import or synchronize Gravity Forms from JSON exports in the theme's <code>gravityforms/</code> directory.</p>

            <?php if (is_array($result)): ?>
                <div class="notice notice-<?php echo esc_attr((string) ($result['type'] ?? 'success')); ?> is-dismissible">
                    <p><strong><?php echo esc_html((string) ($result['message'] ?? '')); ?></strong></p>
                    <?php if (!empty($result['details']) && is_array($result['details'])): ?>
                        <ul>
                            <?php foreach ($result['details'] as $detail): ?>
                                <li><?php echo esc_html((string) $detail); ?></li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endif; ?>
                </div>
            <?php endif; ?>

            <div class="card" style="max-width: 100%;">
                <form method="post">
                    <?php wp_nonce_field('gf_sync_action', 'gf_sync_nonce'); ?>

                    <h2 style="margin-top: 0;">Files</h2>
                    <p style="color: #555; margin-top: -8px;">
                        <?php echo intval($stats['json_files']); ?> JSON file(s) &mdash;
                        <?php echo intval($totalForms); ?> form(s) in JSON &mdash;
                        <?php echo intval($stats['existing_forms']); ?> form(s) in database.
                        Use <strong>Maps to</strong> to override title-matching or skip individual forms.
                    </p>

                    <?php if (!empty($stats['files'])):
                        $dbFormsByTitle = array_column($stats['db_forms'], 'id', 'title');
                        ?>
                        <div style="margin-bottom: 12px;">
                            <span style="font-weight: 600; display: block; margin-bottom: 6px;">Select file:</span>
                            <div style="display: flex; flex-wrap: wrap; gap: 10px;">
                                <?php foreach ($stats['files'] as $file): ?>
                                    <label style="display: flex; align-items: center; gap: 5px; cursor: pointer;">
                                        <input type="checkbox" class="gf-file-checkbox" data-file="<?php echo esc_attr($file['name']); ?>" checked>
                                        <code><?php echo esc_html($file['name']); ?></code>
                                    </label>
                                <?php endforeach; ?>
                            </div>
                        </div>

                        <table class="widefat striped" id="gf_forms_table" style="margin-bottom: 16px; table-layout: fixed;">
                            <colgroup>
                                <col style="width: 28%;">
                                <col style="width: 37%;">
                                <col style="width: 35%;">
                            </colgroup>
                            <thead>
                                <tr>
                                    <th>Form title (JSON)</th>
                                    <th>Maps to</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                <?php foreach ($stats['files'] as $file): ?>
                                    <?php if ($file['parse_error']): ?>
                                        <tr data-file="<?php echo esc_attr($file['name']); ?>">
                                            <td colspan="3" style="color: #b32d2e;">
                                                &#10007; <code><?php echo esc_html($file['name']); ?></code> &mdash; invalid JSON
                                            </td>
                                        </tr>
                                    <?php else: ?>
                                        <?php foreach ($file['forms'] as $form):
                                            $inputName = 'gf_mapping[' . esc_attr($file['name']) . '][' . intval($form['index']) . ']';
                                            $matchedDbId = $form['exists_in_db'] ? ($dbFormsByTitle[$form['title']] ?? null) : null;
                                            ?>
                                            <tr data-file="<?php echo esc_attr($file['name']); ?>">
                                                <td><?php echo esc_html($form['title']); ?></td>
                                                <td>
                                                    <select name="<?php echo $inputName; ?>" style="width: 100%;">
                                                        <option value="auto">Auto (match by title)</option>
                                                        <option value="skip">Skip</option>
                                                        <option value="new" <?php echo !$form['exists_in_db'] ? ' selected' : ''; ?>>Import as new</option>
                                                        <?php if (!empty($stats['db_forms'])): ?>
                                                            <optgroup label="Pin to existing form">
                                                                <?php foreach ($stats['db_forms'] as $dbForm): ?>
                                                                    <option value="<?php echo esc_attr((string) $dbForm['id']); ?>" <?php echo $matchedDbId === $dbForm['id'] ? ' selected' : ''; ?>>
                                                                        #<?php echo intval($dbForm['id']); ?>: <?php echo esc_html($dbForm['title']); ?>
                                                                    </option>
                                                                <?php endforeach; ?>
                                                            </optgroup>
                                                        <?php endif; ?>
                                                    </select>
                                                </td>
                                                <td style="white-space: nowrap;">
                                                    <?php if ($form['exists_in_db']): ?>
                                                        <span style="color: #1a7f37;">&#10003; Matched</span>
                                                    <?php elseif ($form['in_trash']): ?>
                                                        <span style="color: #b32d2e;">In trash</span>
                                                    <?php else: ?>
                                                        <span style="color: #9a6700;">No match</span>
                                                    <?php endif; ?>
                                                </td>
                                            </tr>
                                        <?php endforeach; ?>
                                    <?php endif; ?>
                                <?php endforeach; ?>
                            </tbody>
                        </table>

                        <script>
                            (function () {
                                function getChecked() {
                                    var checked = new Set();
                                    document.querySelectorAll('.gf-file-checkbox:checked').forEach(function (cb) {
                                        checked.add(cb.dataset.file);
                                    });
                                    return checked;
                                }

                                function filterRows() {
                                    var checked = getChecked();
                                    document.querySelectorAll('#gf_forms_table tbody tr').forEach(function (row) {
                                        row.style.display = checked.has(row.dataset.file) ? '' : 'none';
                                    });
                                }
                                document.querySelectorAll('.gf-file-checkbox').forEach(function (cb) {
                                    cb.addEventListener('change', filterRows);
                                });
                                document.getElementById('gf_forms_table').closest('form').addEventListener('submit', function () {
                                    var checked = getChecked();
                                    document.querySelectorAll('#gf_forms_table tbody tr').forEach(function (row) {
                                        if (!checked.has(row.dataset.file)) {
                                            var s = row.querySelector('select');
                                            if (s) {
                                                s.value = 'skip';
                                            }
                                        }
                                    });
                                });
                                filterRows();
                            }());
                        </script>
                    <?php else: ?>
                        <p><em>No JSON files found in <code><?php echo esc_html($this->formsDir); ?></code>.</em></p>
                    <?php endif; ?>

                    <button
                        type="submit"
                        name="gf_action"
                        value="sync"
                        class="button button-primary"
                        onclick="return confirm('Import new forms AND update existing ones. This may overwrite manual changes. Continue?');"
                    >Sync (Import + Update)</button>
                    &nbsp;
                    <button
                        type="submit"
                        name="gf_action"
                        value="import"
                        class="button button-secondary"
                        onclick="return confirm('Import new forms only (auto-mapped forms that already exist will be skipped). Continue?');"
                    >Import New Forms Only</button>

                    <div style="margin-top: 16px; padding: 12px; background: #f9f9f9; border: 1px solid #ddd; border-radius: 3px;">
                        <p style="margin: 0; color: #555; font-size: 13px;">
                            <strong>Auto:</strong> matches by title. Updated on Sync, skipped on Import Only if already in DB.<br>
                            <strong>Pin to existing form:</strong> always updates that specific form regardless of title, preserving ID, active status, and creation date.<br>
                            <strong>Import as new:</strong> always creates a new entry, even if a matching title already exists.
                        </p>
                    </div>
                </form>
            </div>
        </div>
        <?php
    }

    /**
     * @return array{
     *     json_files: int,
     *     existing_forms: int,
     *     db_forms: array<int, array{id: int, title: string}>,
     *     files: array<int, array{name: string, parse_error: bool, forms: array<int, array{index: int, title: string, exists_in_db: bool, in_trash: bool}>}>,
     * }
     */
    private function formStatistics(): array
    {
        $stats = [
            'json_files' => 0,
            'existing_forms' => 0,
            'db_forms' => [],
            'files' => [],
        ];

        $existingByTitle = [];
        $trashedByTitle = [];

        if (class_exists(\GFAPI::class)) {
            $existing = array_merge(\GFAPI::get_forms(true, false), \GFAPI::get_forms(false, false));
            $trashed = \GFAPI::get_forms(false, true);
            $stats['existing_forms'] = count($existing);
            $stats['db_forms'] = array_map(
                static fn (array $f): array => ['id' => (int) $f['id'], 'title' => (string) ($f['title'] ?? '')],
                $existing,
            );
            $existingByTitle = array_column($existing, null, 'title');
            $trashedByTitle = array_column($trashed, null, 'title');
        }

        if (!is_dir($this->formsDir)) {
            return $stats;
        }

        $files = glob($this->formsDir . '*.json') ?: [];
        $stats['json_files'] = count($files);

        foreach ($files as $file) {
            $fileInfo = [
                'name' => basename($file),
                'parse_error' => false,
                'forms' => [],
            ];

            $decoded = $this->readJsonFile($file);
            if ($decoded === null) {
                $fileInfo['parse_error'] = true;
                $stats['files'][] = $fileInfo;

                continue;
            }

            foreach ($decoded as $index => $formData) {
                if (!is_array($formData) || !isset($formData['title'])) {
                    continue;
                }

                $title = (string) $formData['title'];
                $fileInfo['forms'][] = [
                    'index' => (int) $index,
                    'title' => $title,
                    'exists_in_db' => isset($existingByTitle[$title]),
                    'in_trash' => !isset($existingByTitle[$title]) && isset($trashedByTitle[$title]),
                ];
            }

            $stats['files'][] = $fileInfo;
        }

        return $stats;
    }

    /**
     * @param array<string, array<int, GravityFormsMappingDecision>> $mapping
     * @return array{type: string, message: string, details: array<int, string>}
     */
    private function syncForms(bool $updateExisting, array $mapping): array
    {
        if (!class_exists(\GFAPI::class)) {
            return $this->result(GravityFormsSyncResultType::Error, 'Gravity Forms plugin is not active or API not available.');
        }

        if (!is_dir($this->formsDir)) {
            return $this->result(GravityFormsSyncResultType::Error, 'Gravity forms directory not found.');
        }

        $files = glob($this->formsDir . '*.json') ?: [];
        if ($files === []) {
            return $this->result(GravityFormsSyncResultType::Warning, 'No JSON files found.');
        }

        $existingForms = array_merge(\GFAPI::get_forms(true, false), \GFAPI::get_forms(false, false));
        $existingByTitle = array_column($existingForms, null, 'title');
        $existingById = array_column($existingForms, null, 'id');
        $trashedByTitle = array_column(\GFAPI::get_forms(false, true), null, 'title');

        $imported = 0;
        $updated = 0;
        $skipped = 0;
        $errors = 0;
        $details = [];

        foreach ($files as $file) {
            $filename = basename($file);

            $decoded = $this->readJsonFile($file);
            if ($decoded === null) {
                $details[] = "{$filename}: invalid JSON format";
                $errors++;

                continue;
            }

            foreach ($decoded as $index => $formData) {
                if (!is_array($formData) || !isset($formData['title'])) {
                    continue;
                }

                $formTitle = (string) $formData['title'];
                $label = "{$filename} '{$formTitle}'";
                $decision = $mapping[$filename][(int) $index] ?? new GravityFormsMappingDecision(GravityFormsMappingRule::Auto);

                if ($decision->rule === GravityFormsMappingRule::Skip) {
                    $details[] = "{$label}: skipped (manual)";
                    $skipped++;

                    continue;
                }

                if ($decision->rule === GravityFormsMappingRule::New) {
                    unset($formData['id']);
                    $result = \GFAPI::add_form($formData);
                    if (is_wp_error($result)) {
                        $details[] = "{$label}: failed to import — " . $result->get_error_message();
                        $errors++;
                    } else {
                        $details[] = "{$label}: imported as new (ID: {$result})";
                        $imported++;
                    }

                    continue;
                }

                if ($decision->isPinned()) {
                    $pinnedId = (int) $decision->pinnedFormId;
                    if (!isset($existingById[$pinnedId])) {
                        $details[] = "{$label}: pinned form ID #{$pinnedId} not found in database";
                        $errors++;

                        continue;
                    }

                    $existing = $existingById[$pinnedId];
                    $formData['id'] = $existing['id'];
                    $formData['is_active'] = $existing['is_active'];
                    $formData['date_created'] = $existing['date_created'];

                    if ($this->formsAreIdentical($existing, $formData)) {
                        $details[] = "{$label} → #{$pinnedId}: no changes";
                        $skipped++;

                        continue;
                    }

                    $result = \GFAPI::update_form($formData);
                    if (is_wp_error($result)) {
                        $details[] = "{$label}: failed to update #{$pinnedId} — " . $result->get_error_message();
                        $errors++;
                    } else {
                        $details[] = "{$label}: updated #{$pinnedId} '{$existing['title']}'";
                        $updated++;
                        $existingById[$pinnedId] = $formData;
                    }

                    continue;
                }

                if (isset($trashedByTitle[$formTitle])) {
                    $details[] = "{$label}: skipped (form is in trash)";
                    $skipped++;

                    continue;
                }

                if (isset($existingByTitle[$formTitle])) {
                    if (!$updateExisting) {
                        $details[] = "{$label}: skipped (already exists)";
                        $skipped++;

                        continue;
                    }

                    $existing = $existingByTitle[$formTitle];
                    $formData['id'] = $existing['id'];
                    $formData['is_active'] = $existing['is_active'];
                    $formData['date_created'] = $existing['date_created'];

                    if ($this->formsAreIdentical($existing, $formData)) {
                        $details[] = "{$label}: no changes";
                        $skipped++;

                        continue;
                    }

                    $result = \GFAPI::update_form($formData);
                    if (is_wp_error($result)) {
                        $details[] = "{$label}: failed to update — " . $result->get_error_message();
                        $errors++;
                    } else {
                        $details[] = "{$label}: updated";
                        $updated++;
                        $existingByTitle[$formTitle] = $formData;
                    }
                } else {
                    unset($formData['id']);
                    $result = \GFAPI::add_form($formData);
                    if (is_wp_error($result)) {
                        $details[] = "{$label}: failed to import — " . $result->get_error_message();
                        $errors++;
                    } else {
                        $details[] = "{$label}: imported (ID: {$result})";
                        $imported++;
                        $formData['id'] = $result;
                        $existingByTitle[$formTitle] = $formData;
                    }
                }
            }
        }

        $parts = array_filter([
            $imported > 0 ? "{$imported} imported" : '',
            $updated > 0 ? "{$updated} updated" : '',
            $skipped > 0 ? "{$skipped} skipped" : '',
            $errors > 0 ? "{$errors} errors" : '',
        ]);

        $type = GravityFormsSyncResultType::Success;
        if ($errors > 0 && ($imported + $updated) === 0) {
            $type = GravityFormsSyncResultType::Error;
        } elseif ($errors > 0) {
            $type = GravityFormsSyncResultType::Warning;
        }

        return $this->result($type, 'Sync completed: ' . implode(', ', $parts), $details);
    }

    /**
     * @param array<string, mixed> $rawMapping
     * @return array<string, array<int, GravityFormsMappingDecision>>
     */
    private function parseMapping(array $rawMapping): array
    {
        $mapping = [];

        foreach ($rawMapping as $filename => $perFile) {
            if (!is_array($perFile)) {
                continue;
            }

            $cleanFilename = sanitize_file_name((string) $filename);
            if ($cleanFilename === '') {
                continue;
            }

            foreach ($perFile as $index => $rawRule) {
                if (!is_string($rawRule) && !is_int($rawRule)) {
                    continue;
                }

                $rawRule = (string) $rawRule;
                $rule = GravityFormsMappingRule::tryFrom($rawRule);
                if ($rule !== null) {
                    $mapping[$cleanFilename][(int) $index] = new GravityFormsMappingDecision($rule);

                    continue;
                }

                if (ctype_digit($rawRule)) {
                    $mapping[$cleanFilename][(int) $index] = new GravityFormsMappingDecision(
                        GravityFormsMappingRule::Auto,
                        (int) $rawRule,
                    );
                }
            }
        }

        return $mapping;
    }

    /**
     * @return array<int, array<string, mixed>>|null
     */
    private function readJsonFile(string $path): ?array
    {
        $raw = file_get_contents($path);
        if ($raw === false) {
            return null;
        }

        $decoded = json_decode($raw, true);

        return is_array($decoded) && $decoded !== [] ? $decoded : null;
    }

    /**
     * @param array<string, mixed> $existingForm
     * @param array<string, mixed> $newForm
     */
    private function formsAreIdentical(array $existingForm, array $newForm): bool
    {
        foreach (['id', 'is_active', 'date_created'] as $field) {
            unset($existingForm[$field], $newForm[$field]);
        }

        return wp_json_encode($existingForm) === wp_json_encode($newForm);
    }

    /**
     * @param array<int, string> $details
     * @return array{type: string, message: string, details: array<int, string>}
     */
    private function result(GravityFormsSyncResultType $type, string $message, array $details = []): array
    {
        return [
            'type' => $type->value,
            'message' => $message,
            'details' => $details,
        ];
    }

    private function resultCacheKey(): string
    {
        return 'gf_sync_' . get_current_blog_id();
    }
}
