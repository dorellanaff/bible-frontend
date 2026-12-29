"use client"

import { BookMarked, Cloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface SyncNoticeDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onSignIn: () => void
}

export function SyncNoticeDialog({
  isOpen,
  onOpenChange,
  onSignIn,
}: SyncNoticeDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookMarked className="h-6 w-6" />
          </div>
          <DialogTitle className="font-headline text-2xl">Versículo guardado</DialogTitle>
          <DialogDescription>
            Tus versículos quedan guardados en este navegador. Inicia sesión para sincronizarlos entre dispositivos.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Button className="h-12 w-full" onClick={onSignIn}>
            <Cloud className="mr-2 h-4 w-4" />
            Iniciar sesión
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
            Seguir leyendo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
