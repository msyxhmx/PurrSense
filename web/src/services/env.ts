// Build-time settings from web/.env.local (gitignored). With no Firebase config the app runs on sample data.

const env = import.meta.env

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
}

/** reCAPTCHA v3 site key for App Check on the hosted build. */
export const recaptchaSiteKey = env.VITE_RECAPTCHA_SITE_KEY as string | undefined

/** `?sample` forces sample mode even when the build has a Firebase config. */
const forceSample = typeof location !== 'undefined' && new URLSearchParams(location.search).has('sample')

export const isSample = forceSample || !firebaseConfig.apiKey || !firebaseConfig.appId || !firebaseConfig.projectId

/** Narrow screens and phone browsers: Gemini Nano in Chrome is desktop only. */
export const isPhone = typeof window !== 'undefined'
  && (window.matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))
