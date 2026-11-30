// Build-time settings from web/.env.local (gitignored). With no Firebase config the app runs on sample data.

// Each value is read by name: copying import.meta.env as a whole would put every VITE_ variable in the build.

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

/** reCAPTCHA Enterprise key ID for App Check on the hosted build (a public site key). */
export const recaptchaEnterpriseKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY as string | undefined

/** `?sample` forces sample mode even when the build has a Firebase config. */
const forceSample = typeof location !== 'undefined' && new URLSearchParams(location.search).has('sample')

export const isSample = forceSample || !firebaseConfig.apiKey || !firebaseConfig.appId || !firebaseConfig.projectId

/** Narrow screens and phone browsers: Gemini Nano in Chrome is desktop only. */
export const isPhone = typeof window !== 'undefined'
  && (window.matchMedia('(max-width: 760px)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))
