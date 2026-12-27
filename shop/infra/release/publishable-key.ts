export const PUBLISHABLE_KEY_QUESTION =
    "SELECT id, token FROM api_key WHERE type = 'publishable' AND revoked_at IS NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1";
