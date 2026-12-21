"use client"

import { Chrome, LogOut, ShieldCheck } from 'lucide-react'
import type { User } from 'firebase/auth'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface AccountDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  user: User | null
  isConfigured: boolean
  isSigningIn: boolean
  onGoogleSignIn: () => void
  onSignOut: () => void
}

export function AccountDialog({
  isOpen,
  onOpenChange,
  user,
  isConfigured,
  isSigningIn,
  onGoogleSignIn,
  onSignOut,
}: AccountDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <DialogTitle className="font-headline text-2xl">
            {user ? 'Tu cuenta Lamp' : 'Sincroniza tus versículos'}
          </DialogTitle>
          <DialogDescription>
            {user
              ? 'Tu cuenta mantiene tus versículos resaltados sincronizados.'
              : 'Inicia sesión para acceder a tus versículos desde otros dispositivos.'}
          </DialogDescription>
        </DialogHeader>

        {user ? (
          <div className="space-y-4">
            <div className="rounded-xl border bg-secondary/50 p-4">
              <p className="font-medium text-foreground">{user.displayName || 'Cuenta Google'}</p>
              <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
            </div>
            <Button variant="outline" className="w-full" onClick={onSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Cerrar sesión
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              className="h-12 w-full"
              onClick={onGoogleSignIn}
              disabled={!isConfigured || isSigningIn}
            >
              <Chrome className="mr-2 h-4 w-4" />
              {isSigningIn ? 'Conectando…' : 'Continuar con Google'}
            </Button>
            <Button variant="outline" className="h-12 w-full" disabled>
              <span className="min-w-0 whitespace-normal px-2 text-center leading-tight">
                Apple estará disponible cuando se configure Apple Developer
              </span>
            </Button>
            {!isConfigured && (
              <p className="rounded-lg bg-muted p-3 text-sm leading-relaxed text-muted-foreground">
                El login estará disponible cuando se cree el proyecto Firebase y se configure Google Authentication.
              </p>
            )}
            <p className="text-center text-xs text-muted-foreground">
              Tus versículos guardados localmente no se eliminan al iniciar sesión.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
