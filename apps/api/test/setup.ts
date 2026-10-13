// Preloaded by `npm test`: provides dummy values for env vars that are not set locally.
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.ENCRYPTION_KEY ||= '0'.repeat(64);
process.env.META_WHATSAPP_APP_SECRET ||= 'test-app-secret';
process.env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN ||= 'test-verify-token';
process.env.WEB_ORIGIN ||= 'http://localhost:5173';
