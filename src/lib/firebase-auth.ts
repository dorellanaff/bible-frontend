"use client"

import {
  getApp,
  getApps,
  initializeApp,
  FirebaseError,
} from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = () =>
  Object.values(firebaseConfig).every((value) => Boolean(value))

export const getFirebaseAuth = (): Auth => {
  if (!isFirebaseConfigured()) {
    throw new Error('Falta configurar Firebase Authentication.')
  }

  const app = getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig)
  return getAuth(app)
}

export const signInWithGoogle = async () => {
  const auth = getFirebaseAuth()
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  try {
    return await signInWithPopup(auth, provider)
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, provider)
      return
    }

    throw error
  }
}

export const signOutFromFirebase = () => signOut(getFirebaseAuth())
