/** Site key de Cloudflare Turnstile (ver `components/CaptchaWidget`). `null` = captcha apagado. */
export const TURNSTILE_SITE_KEY: string | null =
  import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || null
