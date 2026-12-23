// Server-side only. A partial configuration must not offer a form that fails on submit.
// The security check always accepts this app's own address
// (src/lib/security/turnstile.ts), so no hostname setting can hide the form.
export function canReceiveGuestMessages() {
  return Boolean(
    process.env.DATABASE_URL &&
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
    process.env.TURNSTILE_SECRET_KEY &&
    process.env.RESEND_API_KEY
  );
}
