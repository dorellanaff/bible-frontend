"use client"

import {
  getApp,
  getApps,
  initializeApp,
} from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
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
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return signInWithPopup(getFirebaseAuth(), provider)
}

export const signOutFromFirebase = () => signOut(getFirebaseAuth())
