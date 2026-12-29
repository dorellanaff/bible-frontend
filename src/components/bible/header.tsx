
"use client"

import * as React from 'react'
import Link from 'next/link'
import { ChevronsUpDown, Search, UserRound } from 'lucide-react'
import { VersionSelector, type VersionSelectorProps } from './version-selector'
import { Button } from '../ui/button'
import { cn, toTitleCase } from '@/lib/utils'
import type { BibleVersion, Book } from '@/lib/bible-data'
import { ReadingProgressBar } from './reading-progress-bar'
import { useIsMobile } from '@/hooks/use-mobile'
import { SettingsMenu } from './settings-menu'


interface AppHeaderProps extends Omit<VersionSelectorProps, 'selectedVersion' | 'onVersionChange'> {
  book: Book | null;
  chapter: number | null;
  textSize: number;
  onTextSizeChange: (size: number) => void;
  onBookSelect: () => void;
  onChapterSelect: () => void;
  selectedVersion: string;
  onVersionChange: (version: string) => void;
  onDataRefresh: () => void;
  onInfo: () => void;
  mobileFeedMode: boolean;
  onMobileFeedModeChange: (enabled: boolean) => void;
  onSearch: () => void;
  hasAccount: boolean;
  onAccountClick: () => void;
}

export function AppHeader({ 
  book, 
  chapter,
  textSize, 
  onTextSizeChange, 
  onBookSelect, 
  onChapterSelect,
  onDataRefresh,
  onInfo,
  mobileFeedMode,
  onMobileFeedModeChange,
  onSearch,
  hasAccount,
  onAccountClick,
  ...versionProps 
}: AppHeaderProps) {
  const isMobile = useIsMobile();
  
  const showReadingNav = book && chapter;

  return (
    <header
      className="sticky top-0 z-40 border-b border-border/70 bg-card/90 shadow-sm backdrop-blur-xl"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <div className="flex-shrink-0 flex items-center gap-2">
             <VersionSelector {...versionProps} />
          </div>
          
          <div className="flex-1 min-w-0 text-center">
             {showReadingNav ? (
                <div className="flex items-center justify-center gap-2">
                   {isMobile ? (
                      <Button variant="ghost" onClick={onBookSelect} className="font-headline font-bold text-lg p-1 h-auto truncate flex items-center gap-1 whitespace-nowrap">
                          <span className="truncate">{book ? toTitleCase(book.name) : ''}</span>
                          <ChevronsUpDown className="h-4 w-4 opacity-50 flex-shrink-0" />
                      </Button>
                    ) : (
                      <div className="font-headline font-bold text-lg p-1 h-auto truncate flex items-center gap-1 whitespace-nowrap">
                        <span className="truncate">{book ? toTitleCase(book.name) : ''}</span>
                      </div>
                    )}
                  <Button variant="ghost" onClick={onChapterSelect} className="font-headline font-bold text-lg p-1 h-auto flex items-center gap-1">
                      <span>{chapter}</span>
                      <ChevronsUpDown className="h-4 w-4 opacity-50 flex-shrink-0" />
                  </Button>
                </div>
             ) : (
               <Link href="/" className="cursor-pointer">
                <h1 className="text-xl sm:text-2xl font-headline font-bold text-foreground truncate">
                  Lamp
                </h1>
               </Link>
             )}
          </div>

          <div className="flex-shrink-0 flex justify-end items-center gap-2">
            <Button
              variant={hasAccount ? "secondary" : "outline"}
              size="sm"
              className="h-10 w-10 rounded-full px-0 sm:w-auto sm:px-3"
              onClick={onAccountClick}
              aria-label={hasAccount ? "Ver cuenta" : "Iniciar sesión"}
            >
              <UserRound className="h-4 w-4" />
              <span className="hidden sm:inline">{hasAccount ? "Cuenta" : "Entrar"}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={onSearch}
              aria-label="Buscar versículos"
            >
              <Search className="h-5 w-5" />
            </Button>
            <SettingsMenu
              textSize={textSize}
              onTextSizeChange={onTextSizeChange}
              onDataRefresh={onDataRefresh}
              onInfo={onInfo}
              mobileFeedMode={mobileFeedMode}
              onMobileFeedModeChange={onMobileFeedModeChange}
            />
          </div>
        </div>
      </div>
       <ReadingProgressBar />
    </header>
  )
}
