
"use client"

import { useState, useEffect, useCallback, useRef } from 'react'
import type { Book, VerseData, BibleVersion } from '@/lib/bible-data'
import { getBibleVersions, getBibleBooks } from '@/lib/bible-data'
import { getChapterFromDb, saveChapterToDb, isVersionDownloaded, deleteVersionFromDb, getAllHighlightedVerses, HighlightedVerse, saveHighlightedVerse, removeHighlightedVerse, getHighlightForVerse, getHighlightedVersesForBook, searchDownloadedVerses, DownloadedSearchResult } from '@/lib/db';
import { AppHeader } from '@/components/bible/header'
import { BookSelector } from '@/components/bible/book-selector'
import { ChapterViewer } from '@/components/bible/chapter-viewer'
import { VerseComparisonDialog } from '@/components/bible/verse-comparison-dialog'
import { ConcordanceDialog } from '@/components/bible/concordance-dialog'
import { useToast } from "@/hooks/use-toast"
import { Card, CardContent } from '@/components/ui/card';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, toTitleCase } from '@/lib/utils';
import { ChapterSelectorDrawer } from '@/components/bible/chapter-selector-drawer';
import { LoadingAnimation } from '@/components/bible/loading-animation';
import { HighlightedVersesDialog } from '@/components/bible/highlighted-verses-dialog';
import { InfoDialog } from '@/components/bible/info-dialog';
import { API_BASE_URL } from '@/lib/api';
import { BookOpen, ChevronLeft, ChevronRight, Heart, Library, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchDialog } from '@/components/bible/search-dialog';

type SelectedVerse = { book: string; chapter: number; verse: number; text: string; version: string; references?: { source: string; target: string }[] };

export default function Home() {
  const [versions, setVersions] = useState<BibleVersion[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [version, setVersion] = useState<string>('')
  const [book, setBook] = useState<Book | null>(null)
  const [chapter, setChapter] = useState<number | null>(null)
  const [textSize, setTextSize] = useState(1)
  const [mobileFeedMode, setMobileFeedMode] = useState(false)
  const [activeVerse, setActiveVerse] = useState(1)
  
  const [selectedVerse, setSelectedVerse] = useState<SelectedVerse | null>(null);
  const [isCompareOpen, setCompareOpen] = useState(false);
  const [isConcordanceOpen, setConcordanceOpen] = useState(false);
  const [isHighlightsOpen, setHighlightsOpen] = useState(false);
  const [bookForHighlights, setBookForHighlights] = useState<Book | null>(null);
  const [isInfoDialogOpen, setInfoDialogOpen] = useState(false);

  const [isChapterSelectorOpen, setChapterSelectorOpen] = useState(false);
  const [isClient, setIsClient] = useState(false)
  const [isStateRestored, setIsStateRestored] = useState(false);
  
  const [chapterContent, setChapterContent] = useState<VerseData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [chapterLoadError, setChapterLoadError] = useState(false);
  const [chapterRetryCount, setChapterRetryCount] = useState(0);
  
  const [mobileView, setMobileView] = useState<'selection' | 'reading'>('selection');
  const isMobile = useIsMobile();
  
  const chapterViewerRef = useRef<HTMLDivElement>(null);
  const pendingHighlightScrollRef = useRef<{ chapter: number; verse: number } | null>(null);
  const [comparisonVersions, setComparisonVersions] = useState<string[]>([]);

  const [highlightedVerses, setHighlightedVerses] = useState<HighlightedVerse[]>([]);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DownloadedSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);


  const { toast } = useToast();

  const fetchHighlightedVerses = useCallback(async () => {
    const highlights = await getAllHighlightedVerses();
    setHighlightedVerses(highlights);
  }, []);

  useEffect(() => {
    async function fetchData() {
      const [fetchedVersions, fetchedBooks] = await Promise.all([getBibleVersions(), getBibleBooks(), fetchHighlightedVerses()]);
      setVersions(fetchedVersions);
      setBooks(fetchedBooks);

      const storedVersion = localStorage.getItem('bible-version');
      if (storedVersion) {
        setVersion(storedVersion);
      } else if (fetchedVersions.length > 0) {
        setVersion(fetchedVersions[0].abbreviation);
      }
    }
    fetchData();
  }, [fetchHighlightedVerses]);

  useEffect(() => {
    if (!isSearchOpen) return;
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setHasSearched(false);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setHasSearched(true);
    const timeout = window.setTimeout(async () => {
      try {
        const results = await searchDownloadedVerses(version, books, searchQuery);
        if (!cancelled) setSearchResults(results);
      } catch (error) {
        console.error("Failed to search downloaded verses:", error);
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [isSearchOpen, searchQuery, version, books]);

  // Effect to run on client-side mount
  useEffect(() => {
    setIsClient(true)

    // Load saved settings from localStorage
    const storedTextSize = localStorage.getItem('bible-text-size');
    const storedComparisonVersions = localStorage.getItem('bible-comparison-versions');
    const storedMobileFeedMode = localStorage.getItem('bible-mobile-feed-mode');

    setMobileFeedMode(storedMobileFeedMode === 'true');

    if (storedComparisonVersions) {
      try {
        const parsed = JSON.parse(storedComparisonVersions);
        if (Array.isArray(parsed)) {
          setComparisonVersions(parsed);
        }
      } catch (error) {
        console.error("Invalid comparison versions in localStorage:", error);
        localStorage.removeItem('bible-comparison-versions');
      }
    }
    
    if (storedTextSize) {
      const size = parseFloat(storedTextSize);
      if (!isNaN(size) && size > 0) {
        setTextSize(size);
        document.documentElement.style.setProperty('--text-size', size.toString());
      }
    }

  }, []);

  useEffect(() => {
    if (isClient && books.length > 0 && !isStateRestored) {
        const storedBookName = localStorage.getItem('bible-book');
        const storedChapter = localStorage.getItem('bible-chapter');

        if (storedBookName && storedChapter) {
            const foundBook = books.find(b => b.name === storedBookName);
            const chapterNum = parseInt(storedChapter, 10);
            if (foundBook && !isNaN(chapterNum) && chapterNum >= 1 && chapterNum <= foundBook.chapters) {
                setBook(foundBook);
                setChapter(chapterNum);
                if (window.innerWidth < 1024) {
                    setMobileView('reading');
                }
            }
        }
        setIsStateRestored(true);
    }
  }, [books, isClient, isStateRestored]);
  
  // Effect to save settings to localStorage
  useEffect(() => {
    if (isClient) {
      if (version) {
        localStorage.setItem('bible-version', version);
      }
      if (book) {
        localStorage.setItem('bible-book', book.name);
      }
      if (chapter !== null) {
        localStorage.setItem('bible-chapter', chapter.toString());
      }
      localStorage.setItem('bible-comparison-versions', JSON.stringify(comparisonVersions));
    }
  }, [version, book, chapter, isClient, comparisonVersions]);
  
  useEffect(() => {
    if (!book || chapter === null || !version) return;

    const controller = new AbortController();
    let isCancelled = false;

    const fetchChapterContent = async () => {
      setIsLoading(true);
      setChapterLoadError(false);
      setChapterContent([]);
      
      if (chapterViewerRef.current) {
        chapterViewerRef.current.scrollTop = 0;
      }
      document.documentElement.style.setProperty('--scroll-progress', '0%');
      
      try {
        const dbContent = await getChapterFromDb(version, book, chapter);
        if (isCancelled) return;
        if (dbContent) {
          setChapterContent(dbContent);
          return;
        }

        const bookName = book.name.toLowerCase().replace(/ /g, '');
        const apiVersion = version;
        const response = await fetch(`${API_BASE_URL}/api/bible/${bookName}/${chapter}?version=${apiVersion}`, {
          signal: controller.signal,
        });
        
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        
        const data = await response.json();
        if (isCancelled) return;
        const content = data.chapter?.[0]?.data || [];
        setChapterContent(content);

        const versionIsMarkedForDownload = await isVersionDownloaded(version);
        if (!isCancelled && versionIsMarkedForDownload) {
          await saveChapterToDb(version, book, chapter, content);
        }

      } catch (error) {
          if (isCancelled || (error as Error).name === 'AbortError') return;
          console.error("Failed to fetch chapter content:", error);
          toast({
            variant: "destructive",
            title: "Error de Conexión",
            description: "No se pudo cargar el capítulo. Por favor, revisa tu conexión a internet o inténtalo de nuevo más tarde.",
          });
          setChapterLoadError(true);
          setChapterContent([]);
      } finally {
          if (!isCancelled) {
            setIsLoading(false);
          }
      }
    };
    
    fetchChapterContent();

    return () => {
      isCancelled = true;
      controller.abort();
    };
    
  }, [book, chapter, version, toast, chapterRetryCount]);


  const handleTextSizeChange = (newSize: number) => {
    setTextSize(newSize)
    localStorage.setItem('bible-text-size', newSize.toString())
    document.documentElement.style.setProperty('--text-size', newSize.toString())
  }

  const handleMobileFeedModeChange = (enabled: boolean) => {
    setMobileFeedMode(enabled)
    localStorage.setItem('bible-mobile-feed-mode', enabled.toString())
    if (!enabled) {
      setActiveVerse(1)
    }
  }

  const handleBookSelect = (selectedBook: Book | null) => {
    setBook(selectedBook)
    setChapter(null) // Reset chapter selection
    if (selectedBook) {
      setChapterSelectorOpen(true);
    }
  }
  
  const handleChapterSelect = (selectedChapter: number) => {
    setChapter(selectedChapter)
    setChapterSelectorOpen(false);
    if (chapterViewerRef.current) {
      chapterViewerRef.current.scrollTop = 0;
    }
    if (isMobile) {
      setMobileView('reading');
    }
  }
  
  const handleHeaderBookSelect = () => {
    if (isMobile) {
      setMobileView(prev => prev === 'reading' ? 'selection' : 'reading');
    }
  }
  
  const handleHeaderChapterSelect = () => {
    if (book) {
      setChapterSelectorOpen(true);
    }
  }

  const handleNextChapter = () => {
    if (book && chapter && chapter < book.chapters) {
      handleChapterSelect(chapter + 1);
    }
  };

  const handlePreviousChapter = () => {
    if (book && chapter && chapter > 1) {
      handleChapterSelect(chapter - 1);
    }
  };

  const handleBackToBooks = () => {
    setChapterSelectorOpen(false);
    if (isMobile) {
      setMobileView('selection');
    }
  }

  const handleCompare = (verse: SelectedVerse) => {
    if (versions.length === 0) {
      toast({ variant: "destructive", title: "Error", description: "Las versiones aún no se han cargado. Inténtalo de nuevo en un momento." });
      return;
    }
    setSelectedVerse(verse);
    setCompareOpen(true);
  }

  const handleConcordance = (verse: SelectedVerse) => {
    setSelectedVerse(verse);
    setConcordanceOpen(true);
  }
  
  const handleDownloadVersion = async (versionToDownload: string) => {
    toast({ title: `Versión ${versionToDownload} marcada para uso sin conexión.` });
    try {
      await isVersionDownloaded(versionToDownload, true); // Mark as ready for downloading
      // Re-fetch current chapter to save it if it's from the version we just marked.
      if (versionToDownload === version && chapterContent.length > 0 && book && chapter) {
         await saveChapterToDb(version, book, chapter, chapterContent);
      }
    } catch (error) {
      console.error("Failed to mark version for download:", error);
      toast({ variant: "destructive", title: "Error", description: `No se pudo marcar la versión ${versionToDownload}.` });
    }
  }

  const handleDeleteVersion = async (versionToDelete: string) => {
    toast({ title: `Eliminando ${versionToDelete} de la memoria local...` });
    try {
      await deleteVersionFromDb(versionToDelete, books);
      toast({ title: "Versión Eliminada", description: `La versión ${versionToDelete} ha sido eliminada del almacenamiento local.` });
    } catch (error) {
      console.error("Failed to delete version:", error);
      toast({ variant: "destructive", title: "Error al Eliminar", description: `No se pudo eliminar la versión ${versionToDelete}.` });
    }
  }
  
  const handleToggleComparisonVersion = (versionAbbr: string) => {
    setComparisonVersions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(versionAbbr)) {
        newSet.delete(versionAbbr);
      } else {
        newSet.add(versionAbbr);
      }
      return Array.from(newSet);
    });
  };

  const handleHighlight = async (verseInfo: SelectedVerse, color: string | null) => {
    const { book, chapter, verse, text, version, references } = verseInfo;
    if (color) {
      await saveHighlightedVerse({ book, chapter, verse, text, color, version, references });
    } else {
      await removeHighlightedVerse(version, book, chapter, verse);
    }
    fetchHighlightedVerses(); // Refresh highlights
  };

  const handleShowHighlights = (selectedBook: Book) => {
    setBookForHighlights(selectedBook);
    setHighlightsOpen(true);
  }

  const handleShowCurrentHighlights = () => {
    if (book) {
      handleShowHighlights(book);
    }
  }

  const handleNavigateToHighlight = (highlight: HighlightedVerse) => {
    const targetBook = books.find(b => b.name === highlight.book);
    if (targetBook) {
        pendingHighlightScrollRef.current = { chapter: highlight.chapter, verse: highlight.verse };
        setVersion(highlight.version);
        setBook(targetBook);
        setChapter(highlight.chapter);
        setHighlightsOpen(false);
        if (isMobile) {
            setMobileView('reading');
        }
    }
  };

  const handleNavigateToSearchResult = (result: DownloadedSearchResult) => {
    const targetBook = books.find(
      b => b.name.toLocaleLowerCase() === result.book.toLocaleLowerCase()
        || b.name.toLocaleLowerCase().replace(/ /g, '') === result.book.toLocaleLowerCase().replace(/ /g, '')
    );
    if (!targetBook) return;

    pendingHighlightScrollRef.current = { chapter: result.chapter, verse: result.verse };
    setVersion(result.version);
    setBook(targetBook);
    setChapter(result.chapter);
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
    if (isMobile) {
      setMobileView('reading');
    }
  };

  useEffect(() => {
    if (!isLoading && chapterContent.length > 0 && pendingHighlightScrollRef.current) {
      const target = pendingHighlightScrollRef.current;
      if (chapter === target.chapter) {
        pendingHighlightScrollRef.current = null;
        requestAnimationFrame(() => {
          const verseElement = document.getElementById(`verse-${target.chapter}-${target.verse}`);
          if (verseElement && chapterViewerRef.current) {
            chapterViewerRef.current.scrollTo({
              top: verseElement.offsetTop - chapterViewerRef.current.offsetTop,
              behavior: 'smooth',
            });
          }
        });
      }
    }
  }, [isLoading, chapterContent, chapter]);

  const handleDataRefresh = async () => {
    toast({ title: "Actualizando datos...", description: "Por favor, espera un momento." });
    try {
        localStorage.removeItem('bible-versions-cache');
        localStorage.removeItem('bible-books-cache');
        window.location.reload();
    } catch (error) {
        console.error("Failed to refresh data:", error);
        toast({ variant: "destructive", title: "Error", description: "No se pudieron actualizar los datos." });
    }
  };

  const handleOpenInfo = () => {
    setInfoDialogOpen(true);
  }


  if (!isClient || !isStateRestored) {
    return <LoadingAnimation />;
  }

  const oldTestamentBooks = books.filter(b => b.testament === 'AT');
  const newTestamentBooks = books.filter(b => b.testament === 'NT');
  
  const showReadingView = book && chapter;
  const showMobileSelectionView = isMobile && mobileView === 'selection';
  const showMobileReadingView = isMobile && mobileView === 'reading' && showReadingView;

  const versionsForComparison = versions.filter(v => comparisonVersions.includes(v.abbreviation));

  const highlightCounts = books.reduce((acc, book) => {
    acc[book.name] = highlightedVerses.filter(h => h.book === book.name).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <AppHeader 
        book={book}
        chapter={chapter}
        textSize={textSize} 
        onTextSizeChange={handleTextSizeChange} 
        onBookSelect={handleHeaderBookSelect}
        onChapterSelect={handleHeaderChapterSelect}
        versions={versions}
        selectedVersion={version}
        onVersionChange={setVersion}
        onDownload={handleDownloadVersion}
        onDelete={handleDeleteVersion}
        isVersionDownloaded={isVersionDownloaded}
        comparisonVersions={comparisonVersions}
        onToggleComparisonVersion={handleToggleComparisonVersion}
        onDataRefresh={handleDataRefresh}
        onInfo={handleOpenInfo}
        mobileFeedMode={mobileFeedMode}
        onMobileFeedModeChange={handleMobileFeedModeChange}
        onSearch={() => setSearchOpen(true)}
      />
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full min-h-0 w-full flex-col gap-4 p-3 sm:gap-5 sm:p-5 lg:flex-row lg:gap-6 lg:p-8">
          <aside className={cn(
            "h-full min-h-0 w-full pt-1 lg:w-1/3 xl:w-1/4",
            { 'hidden lg:block': showMobileReadingView, 'block': !showMobileReadingView }
          )}>
            <BookSelector
              oldTestamentBooks={oldTestamentBooks}
              newTestamentBooks={newTestamentBooks}
              selectedBook={book}
              onBookSelect={handleBookSelect}
              highlightCounts={highlightCounts}
              onShowHighlights={handleShowHighlights}
            />
          </aside>
          
          <section className={cn(
            "flex h-full min-h-0 min-w-0 w-full flex-grow flex-col lg:w-2/3 xl:w-3/4",
            { 'hidden': showMobileSelectionView, 'block': !showMobileSelectionView }
          )}>
            <div
              className={cn(
                "h-full w-full overflow-y-auto overscroll-contain rounded-2xl lg:rounded-2xl",
                isMobile && mobileFeedMode && "snap-y snap-mandatory scroll-smooth touch-pan-x"
              )}
              ref={chapterViewerRef}
              onScroll={(e) => {
                const target = e.currentTarget;
                const maxScroll = target.scrollHeight - target.clientHeight;
                const progress = maxScroll > 0 ? Math.min(100, Math.max(0, (target.scrollTop / maxScroll) * 100)) : 0;
                document.documentElement.style.setProperty('--scroll-progress', `${progress.toFixed(1)}%`);
              }}
            >
              {showReadingView ? (
                <ChapterViewer
                  book={book}
                  chapter={chapter}
                  version={version}
                  content={chapterContent}
                  isLoading={isLoading}
                  hasError={chapterLoadError}
                  onRetry={() => setChapterRetryCount((count) => count + 1)}
                  onCompareVerse={handleCompare}
                  onConcordance={handleConcordance}
                  onHighlight={handleHighlight}
                  getHighlightForVerse={getHighlightForVerse}
                  onNextChapter={handleNextChapter}
                  onPreviousChapter={handlePreviousChapter}
                  isMobile={isMobile}
                  mobileFeedMode={mobileFeedMode}
                  scrollContainerRef={chapterViewerRef}
                  onActiveVerseChange={setActiveVerse}
                />
              ) : (
                  <Card className="card-material flex h-full items-center justify-center overflow-hidden bg-card">
                      <CardContent className="relative max-w-lg p-8 text-center sm:p-12">
                          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <BookOpen className="h-7 w-7" />
                          </div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Tu espacio de lectura</p>
                          <h3 className="text-3xl font-headline font-semibold sm:text-4xl">Bienvenido a Lamp</h3>
                          <p className="mx-auto mt-3 max-w-sm leading-relaxed text-muted-foreground">Elige un libro y un capítulo para comenzar. Tu lectura te espera.</p>
                      </CardContent>
                  </Card>
              )}
            </div>
          </section>
        </div>
      </main>

      {isMobile && showReadingView && mobileFeedMode && (
        <aside
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-2 z-30 flex w-11 flex-col items-center gap-2 rounded-full border border-border/70 bg-card/95 py-2 shadow-lg backdrop-blur-xl"
          aria-label="Progreso del capítulo"
        >
          <span className="text-[10px] font-bold tabular-nums text-muted-foreground">
            {activeVerse}
          </span>
          <div className="h-28 w-1 overflow-hidden rounded-full bg-muted">
            <div
              className="w-full rounded-full bg-primary transition-[height] duration-300"
              style={{
                height: `${chapterContent.filter((verse) => verse.type === 'verse').length > 0
                  ? ((chapterContent.filter((verse) => verse.type === 'verse').findIndex((verse) => verse.type === 'verse' && verse.number === activeVerse) + 1)
                    / chapterContent.filter((verse) => verse.type === 'verse').length) * 100
                  : 0}%`,
              }}
            />
          </div>
          <span className="text-[10px] font-bold tabular-nums text-muted-foreground">
            {chapterContent.filter((verse) => verse.type === 'verse').length}
          </span>
        </aside>
      )}

      {isMobile && showReadingView && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/95 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_24px_-18px_hsl(var(--foreground)/0.3)] backdrop-blur-xl"
          aria-label="Navegacion de capitulos"
        >
          <div className="mx-auto grid h-14 max-w-md grid-cols-[48px_48px_1fr_48px_48px] items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12"
              onClick={handlePreviousChapter}
              disabled={!chapter || chapter <= 1}
              aria-label="Capitulo anterior"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar versiculos"
            >
              <Search className="h-5 w-5" />
            </Button>
            <Button
              variant="secondary"
              className="h-12 min-w-0 rounded-full px-3"
              onClick={() => setChapterSelectorOpen(true)}
            >
              <Library className="mr-2 h-4 w-4 flex-shrink-0" />
              <span className="truncate font-headline">
                {toTitleCase(book.name)} {chapter}
              </span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12"
              onClick={handleShowCurrentHighlights}
              aria-label="Ver versiculos resaltados"
            >
              <Heart className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-12 w-12"
              onClick={handleNextChapter}
              disabled={!chapter || chapter >= book.chapters}
              aria-label="Capitulo siguiente"
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </div>
        </nav>
      )}
      
      {selectedVerse && (
        <>
          <VerseComparisonDialog
            isOpen={isCompareOpen}
            onOpenChange={setCompareOpen}
            verseInfo={selectedVerse}
            versions={versionsForComparison}
            books={books}
          />
          <ConcordanceDialog
            isOpen={isConcordanceOpen}
            onOpenChange={setConcordanceOpen}
            verseInfo={selectedVerse}
          />
        </>
      )}

      {book && (
        <ChapterSelectorDrawer
          book={book}
          isOpen={isChapterSelectorOpen}
          onOpenChange={setChapterSelectorOpen}
          onChapterSelect={handleChapterSelect}
          selectedChapter={chapter}
          onGoBack={handleBackToBooks}
        />
      )}

      {bookForHighlights && (
         <HighlightedVersesDialog
            isOpen={isHighlightsOpen}
            onOpenChange={setHighlightsOpen}
            book={bookForHighlights}
            getHighlightedVersesForBook={getHighlightedVersesForBook}
            onNavigate={handleNavigateToHighlight}
         />
      )}
      <SearchDialog
        isOpen={isSearchOpen}
        onOpenChange={setSearchOpen}
        results={searchResults}
        isSearching={isSearching}
        hasSearched={hasSearched}
        query={searchQuery}
        onQueryChange={setSearchQuery}
        onNavigate={handleNavigateToSearchResult}
      />
       <InfoDialog isOpen={isInfoDialogOpen} onOpenChange={setInfoDialogOpen} />
    </div>
  )
}
    

    

    
