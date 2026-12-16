"use client"

import * as React from "react"
import { Search, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { DownloadedSearchResult } from "@/lib/db"
import { toTitleCase } from "@/lib/utils"

interface SearchDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  results: DownloadedSearchResult[]
  isSearching: boolean
  hasSearched: boolean
  query: string
  onQueryChange: (query: string) => void
  onNavigate: (result: DownloadedSearchResult) => void
}

export function SearchDialog({
  isOpen,
  onOpenChange,
  results,
  isSearching,
  hasSearched,
  query,
  onQueryChange,
  onNavigate,
}: SearchDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="left-1/2 top-[max(1rem,env(safe-area-inset-top))] h-[calc(100dvh-2rem)] max-h-[44rem] translate-y-0 rounded-2xl p-0 sm:top-1/2 sm:h-auto sm:max-h-[70dvh] sm:translate-y-[-50%]">
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Buscar en contenido descargado</DialogTitle>
        </DialogHeader>
        <div className="px-4 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Buscar una palabra..."
              className="h-12 pl-9 pr-10"
              autoFocus
              aria-label="Buscar versículos"
            />
            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 h-10 w-10 -translate-y-1/2"
                onClick={() => onQueryChange("")}
                aria-label="Limpiar búsqueda"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-y-auto px-4 pb-4">
          {isSearching ? (
            <div className="space-y-2" aria-label="Buscando">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-2">
              {results.map((result) => (
                <button
                  key={`${result.version}-${result.book}-${result.chapter}-${result.verse}`}
                  type="button"
                  className="w-full rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => onNavigate(result)}
                >
                  <div className="mb-1 text-sm font-semibold text-primary">
                    {toTitleCase(result.book)} {result.chapter}:{result.verse}
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{result.text}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-muted-foreground">
              {hasSearched
                ? "No se encontraron coincidencias."
                : "Escribe al menos dos caracteres."}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
