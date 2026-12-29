"use client"

import { useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase-auth'

export function useFirebaseAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setIsReady(true)
      return
    }

    try {
      return onAuthStateChanged(
        getFirebaseAuth(),
        (nextUser) => {
          setUser(nextUser)
          setIsReady(true)
        },
        (error) => {
          console.error('Firebase authentication state failed:', error)
          setUser(null)
          setIsReady(true)
        },
      )
    } catch (error) {
      console.error('Firebase authentication could not initialize:', error)
      setIsReady(true)
    }
  }, [])

  return { user, isReady, isConfigured: isFirebaseConfigured() }
}
