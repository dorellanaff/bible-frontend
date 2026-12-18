"use client"

import { BookMarked, CloudUpload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface ImportHighlightsDialogProps {
  isOpen: boolean
  count: number
  isImporting: boolean
  onImport: () => void
  onKeepLocal: () => void
}

export function ImportHighlightsDialog({
  isOpen,
  count,
  isImporting,
  onImport,
  onKeepLocal,
}: ImportHighlightsDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open && !isImporting) onKeepLocal()
    }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookMarked className="h-6 w-6" />
          </div>
          <DialogTitle className="font-headline text-2xl">Importar tus versículos</DialogTitle>
          <DialogDescription>
            Encontramos {count} {count === 1 ? 'versículo resaltado' : 'versículos resaltados'} en este navegador.
            Puedes copiarlos a tu cuenta para tenerlos en otros dispositivos. Si los dejas aquí, solo aparecerán cuando cierres sesión.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Button className="h-12 w-full" onClick={onImport} disabled={isImporting}>
            <CloudUpload className="mr-2 h-4 w-4" />
            {isImporting ? 'Importando…' : 'Importar y sincronizar'}
          </Button>
          <Button variant="ghost" className="w-full" onClick={onKeepLocal} disabled={isImporting}>
            Dejarlos solo en este navegador
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
