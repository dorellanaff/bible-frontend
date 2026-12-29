
"use client"

import * as React from 'react'
import { BookOpen, Copy, Share2, BookCopy, Heart, ArrowLeft, RefreshCw, WifiOff } from 'lucide-react'
import type { Book, VerseData } from '@/lib/bible-data'
import { HighlightedVerse } from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from "@/hooks/use-toast"
import { Skeleton } from '@/components/ui/skeleton'
import { cn, toTitleCase } from '@/lib/utils'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';


type SelectedVerse = { book: string; chapter: number; verse: number; text: string; version: string; references?: { source: string; target: string }[] };

interface ChapterViewerProps {
  book: Book;
  chapter: number;
  version: string;
  content: VerseData[];
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  onCompareVerse: (verse: SelectedVerse) => void;
  onConcordance: (verse: SelectedVerse) => void;
  onHighlight: (verse: SelectedVerse, color: string | null) => void | Promise<void>;
  highlightOwnerId?: string;
  highlightRevision?: number;
  getHighlightForVerse: (version: string, book: string, chapter: number, verse: number, ownerId?: string) => Promise<HighlightedVerse | undefined>;
  onNextChapter: () => void;
  onPreviousChapter: () => void;
  isMobile: boolean;
  mobileFeedMode: boolean;
  scrollContainerRef: React.RefObject<HTMLDivElement>;
  onActiveVerseChange: (verse: number) => void;
}

const HIGHLIGHT_COLORS = [
  { name: 'Amarillo', color: '#fef08a', className: 'bg-yellow-200/70' },
  { name: 'Verde', color: '#bbf7d0', className: 'bg-green-200/70' },
  { name: 'Azul', color: '#bfdbfe', className: 'bg-blue-200/70' },
  { name: 'Rosa', color: '#fbcfe8', className: 'bg-pink-200/70' },
  { name: 'Morado', color: '#e9d5ff', className: 'bg-purple-200/70' },
];

export const ChapterViewer = React.forwardRef<HTMLDivElement, ChapterViewerProps>(({ 
    book, 
    chapter, 
    version, 
    content, 
    isLoading, 
    hasError,
    onRetry,
    onCompareVerse, 
    onConcordance,
    onHighlight,
    highlightOwnerId,
    highlightRevision,
    getHighlightForVerse, 
    onNextChapter, 
    onPreviousChapter,
    isMobile,
    mobileFeedMode,
    scrollContainerRef,
    onActiveVerseChange,
}, ref) => {
  const { toast } = useToast()
  
  const [animationClass, setAnimationClass] = React.useState('');
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [highlightedVersesMap, setHighlightedVersesMap] = React.useState<Record<string, HighlightedVerse | undefined>>({});
  const [activeFeedVerse, setActiveFeedVerse] = React.useState(1);

  const [openMenuVerse, setOpenMenuVerse] = React.useState<number | null>(null);
  const [isHighlightMenuOpen, setIsHighlightMenuOpen] = React.useState(false);
  const longPressTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const [selectedVerseNumbers, setSelectedVerseNumbers] = React.useState<Set<number>>(new Set());

  const touchStartPos = React.useRef<{ x: number; y: number } | null>(null);
  const touchEndPos = React.useRef<{ x: number; y: number } | null>(null);
  const isScrolling = React.useRef(false);
  const MIN_SWIPE_DISTANCE = 50;
  
  const referenceLetterMap = React.useMemo(() => {
    const map: Record<number, string> = {};
    if (!content) return map;

    let refCounter = 0;
    content.forEach(verseData => {
        if (verseData.type === 'verse' && verseData.references && verseData.references.length > 0) {
            map[verseData.number] = String.fromCharCode(97 + refCounter); // 97 is 'a'
            refCounter++;
        }
    });
    return map;
  }, [content]);


  React.useEffect(() => {
    let cancelled = false;
    const fetchHighlights = async () => {
        if (!content || content.length === 0) {
          setHighlightedVersesMap({});
          return;
        }
        const verseEntries = content.filter(v => v.type === 'verse');
        const highlights = await Promise.all(
          verseEntries.map(v => getHighlightForVerse(version, book.name, chapter, v.number, highlightOwnerId))
        );
        if (cancelled) return;
        const newMap: Record<string, HighlightedVerse | undefined> = {};
        verseEntries.forEach((v, idx) => {
          newMap[`${chapter}-${v.number}`] = highlights[idx];
        });
        setHighlightedVersesMap(newMap);
    };
    fetchHighlights();
    return () => {
      cancelled = true;
    };
  }, [content, version, book.name, chapter, getHighlightForVerse, highlightOwnerId, highlightRevision]);

  // Reset verse selection when chapter changes
  React.useEffect(() => {
    setSelectedVerseNumbers(new Set());
    setActiveFeedVerse(1);
    onActiveVerseChange(1);
  }, [book, chapter, version]);

  React.useEffect(() => {
    if (!isMobile || !mobileFeedMode) return;

    const verseElements = Array.from(
      contentRef.current?.querySelectorAll<HTMLElement>('[data-feed-verse]') ?? []
    );
    if (verseElements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible) {
          const verse = Number((visible.target as HTMLElement).dataset.feedVerse);
          if (Number.isFinite(verse)) {
            setActiveFeedVerse(verse);
            onActiveVerseChange(verse);
          }
        }
      },
      {
        root: scrollContainerRef.current,
        threshold: [0.35, 0.55, 0.75],
        rootMargin: '-12% 0px -12% 0px',
      }
    );

    verseElements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [content, isMobile, mobileFeedMode, onActiveVerseChange, scrollContainerRef]);


  const handleTouchStart = (e: React.TouchEvent) => {
    touchEndPos.current = null;
    touchStartPos.current = { x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY };
    isScrolling.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPos.current) return;
    const currentY = e.targetTouches[0].clientY;
    
    // Check if user is scrolling vertically
    if (Math.abs(currentY - touchStartPos.current.y) > 10) {
      isScrolling.current = true;
    }
    
    touchEndPos.current = { x: e.targetTouches[0].clientX, y: currentY };
  };

  const handleTouchEnd = () => {
    if (!touchStartPos.current || !touchEndPos.current) {
      touchStartPos.current = null;
      touchEndPos.current = null;
      return;
    }

    const xDist = touchStartPos.current.x - touchEndPos.current.x;
    const yDist = touchStartPos.current.y - touchEndPos.current.y;

    if (
      isMobile &&
      mobileFeedMode &&
      Math.abs(yDist) > Math.abs(xDist) &&
      Math.abs(yDist) > MIN_SWIPE_DISTANCE
    ) {
      const verseElements = Array.from(
        contentRef.current?.querySelectorAll<HTMLElement>('[data-feed-verse]') ?? []
      );
      const currentIndex = verseElements.findIndex(
        (element) => Number(element.dataset.feedVerse) === activeFeedVerse
      );
      const nextIndex = currentIndex + (yDist > 0 ? 1 : -1);
      const nextVerse = verseElements[nextIndex];

      if (nextVerse) {
        const verse = Number(nextVerse.dataset.feedVerse);
        setActiveFeedVerse(verse);
        onActiveVerseChange(verse);
        nextVerse.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } else if (
      Math.abs(xDist) > Math.abs(yDist) * 1.5 &&
      Math.abs(xDist) > 80 &&
      touchStartPos.current.x > 48 &&
      touchStartPos.current.x < window.innerWidth - 48
    ) {
      if (xDist > 0) { // Swipe Left
        if (chapter < book.chapters) {
          setAnimationClass('animate-turn-page-out');
          setTimeout(() => onNextChapter(), 500);
        }
      } else { // Swipe Right
        if (chapter > 1) {
          setAnimationClass('animate-turn-page-out-reverse');
          setTimeout(() => onPreviousChapter(), 500);
        }
      }
    }

    touchStartPos.current = null;
    touchEndPos.current = null;
  };


  React.useEffect(() => {
    if (animationClass.includes('turn-page-out-reverse')) {
        setAnimationClass('animate-turn-page-in-reverse');
    } else if (animationClass.includes('turn-page-out')) {
        setAnimationClass('animate-turn-page-in');
    }
    
    const timer = setTimeout(() => {
        if (animationClass.includes('turn-page-in')) {
            setAnimationClass('');
        }
    }, 500);

    return () => clearTimeout(timer);
  }, [chapter, content, animationClass]);


  const copyToClipboard = () => {
    if (selectedVerseNumbers.size === 0) return;

    const versesToCopy = Array.from(selectedVerseNumbers).sort((a,b) => a - b).map(verseNumber => {
      const verseData = content.find(v => v.type === 'verse' && v.number === verseNumber);
      return verseData ? `${toTitleCase(book.name)} ${chapter}:${verseData.number} - ${verseData.text}` : '';
    }).filter(Boolean);

    const textToCopy = versesToCopy.join('\n\n');
    navigator.clipboard.writeText(textToCopy);
    toast({
      title: "Copiado",
      description: `${selectedVerseNumbers.size} versículo(s) copiado(s) al portapapeles.`,
    });
    setSelectedVerseNumbers(new Set()); // Clear selection
    setOpenMenuVerse(null);
  }
  
  const handleShare = async () => {
    if (selectedVerseNumbers.size === 0) return;

    const sortedVerses = Array.from(selectedVerseNumbers).sort((a, b) => a - b);
    
    const versesToShare = sortedVerses.map(verseNumber => {
        const verseData = content.find(v => v.type === 'verse' && v.number === verseNumber);
        return verseData ? verseData.text : '';
    }).filter(Boolean);

    const firstVerse = sortedVerses[0];
    const lastVerse = sortedVerses[sortedVerses.length - 1];
    
    const isContiguous = sortedVerses.length > 1 && lastVerse - firstVerse === sortedVerses.length - 1;

    let verseRange = '';
    if (sortedVerses.length === 1) {
        verseRange = `${firstVerse}`;
    } else if (isContiguous) {
        verseRange = `${firstVerse}-${lastVerse}`;
    } else {
        verseRange = sortedVerses.join(', ');
    }
    
    const shareText = `${toTitleCase(book.name)} ${chapter}:${verseRange} (${version})\n\n"${versesToShare.join(' ')}"`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${toTitleCase(book.name)} ${chapter}:${verseRange}`,
          text: shareText,
        });
      } catch (error) {
        if ((error as DOMException)?.name !== 'AbortError') {
            console.error('Error al compartir:', error);
            toast({
              variant: "destructive",
              title: "Error",
              description: "No se pudo compartir el/los versículo(s).",
            });
        }
      }
    } else {
        navigator.clipboard.writeText(shareText);
        toast({
            title: "Copiado al portapapeles",
            description: "La función de compartir no está disponible en tu navegador. El contenido ha sido copiado.",
        });
    }
    setSelectedVerseNumbers(new Set()); // Clear selection
    setOpenMenuVerse(null);
  };


  const handleSingleVerseAction = (verseNumber: number, action: (verse: SelectedVerse) => void) => {
    const verseData = content.find(v => v.type === 'verse' && v.number === verseNumber);
    if (!verseData) return;
    action({ book: book.name, chapter, verse: verseData.number, text: verseData.text, version, references: verseData.references });
    setOpenMenuVerse(null);
  }

  const handleHighlightClick = (color: string | null) => {
    if (selectedVerseNumbers.size === 0) return;

    const versesToHighlight = Array.from(selectedVerseNumbers).map(verseNumber => {
        return content.find(v => v.type === 'verse' && v.number === verseNumber);
    }).filter((v): v is VerseData & { type: 'verse' } => !!v && v.type === 'verse');

    versesToHighlight.forEach(verseData => {
        const verseInfo = { book: book.name, chapter, verse: verseData.number, text: verseData.text, version, references: verseData.references };
        void Promise.resolve(onHighlight(verseInfo, color)).catch((error) => {
          console.error('Failed to update highlighted verses:', error);
          toast({
            variant: 'destructive',
            title: 'No se pudo guardar el resaltado',
            description: 'Inténtalo de nuevo.',
          });
        });
        setHighlightedVersesMap(prev => ({
            ...prev,
            [`${chapter}-${verseData.number}`]: color ? {
              ...verseInfo,
              color,
              id: '',
              ownerId: highlightOwnerId ?? '',
              createdAt: new Date(),
              updatedAt: new Date(),
            } : undefined
        }));
    });
    
    setSelectedVerseNumbers(new Set()); // Clear selection after highlighting
    setOpenMenuVerse(null);
    setIsHighlightMenuOpen(false); // Reset to main menu view
    toast({
      title: color ? "Versículo resaltado" : "Resaltado eliminado",
      description: versesToHighlight.length === 1
        ? `Versículo ${versesToHighlight[0].number} actualizado.`
        : `${versesToHighlight.length} versículos actualizados.`,
    });
  }

  const onVerseTouchStart = (e: React.TouchEvent, verseNumber: number) => {
    // Reset scrolling check on new touch
    isScrolling.current = false;
    touchStartPos.current = { x: e.targetTouches[0].clientX, y: e.targetTouches[0].clientY };
    
    longPressTimeoutRef.current = setTimeout(() => {
        // Only trigger long press if not scrolling
        if (!isScrolling.current && longPressTimeoutRef.current) {
            setSelectedVerseNumbers(prev => new Set(prev).add(verseNumber));
            setOpenMenuVerse(verseNumber);
        }
        longPressTimeoutRef.current = null;
    }, 700);
  };

  const onVerseTouchMove = (e: React.TouchEvent) => {
    if (touchStartPos.current) {
      const deltaY = Math.abs(e.targetTouches[0].clientY - touchStartPos.current.y);
      if (deltaY > 10) { // If moved more than 10px vertically, consider it scrolling
        isScrolling.current = true;
        if (longPressTimeoutRef.current) {
          clearTimeout(longPressTimeoutRef.current);
          longPressTimeoutRef.current = null;
        }
      }
    }
  };

  const onVerseTouchEnd = (verseNumber: number) => {
    if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
        if (!isScrolling.current) {
            setSelectedVerseNumbers(prev => {
                const newSet = new Set(prev);
                if (newSet.has(verseNumber)) {
                    newSet.delete(verseNumber);
                } else {
                    newSet.add(verseNumber);
                }
                return newSet;
            });
        }
    }
     // Reset touch start position
    touchStartPos.current = null;
  };

  const handleMenuOpen = (open: boolean) => {
    if (!open) {
      setOpenMenuVerse(null);
      setIsHighlightMenuOpen(false); // Reset highlight menu on close
    }
  };
  
  const renderVerse = (verseData: VerseData, index: number) => {
    if (verseData.type !== 'verse') {
      const key = `${verseData.type}-${index}`;
      return <h3 key={key} className="text-xl font-bold font-headline mt-6 mb-2 text-primary">{verseData.text}</h3>;
    }
    
    const key = `${verseData.type}-${verseData.number}-${index}`;
    const highlight = highlightedVersesMap[`${chapter}-${verseData.number}`];
    const highlightClass = highlight ? HIGHLIGHT_COLORS.find(c => c.color === highlight.color)?.className : '';
    const isSelected = selectedVerseNumbers.has(verseData.number);
    const hasReferences = verseData.references && verseData.references.length > 0;
    const referenceLetter = referenceLetterMap[verseData.number];

    return (
       <p
        key={key}
        className={cn(
          "leading-relaxed",
          isMobile && mobileFeedMode && "bible-feed-verse flex min-h-[70dvh] items-center snap-start scroll-mt-16 px-1 py-12"
        )}
        id={`verse-${chapter}-${verseData.number}`}
        data-feed-verse={isMobile && mobileFeedMode ? verseData.number : undefined}
       >
        {isMobile ? (
          <span
            className={cn(
              "cursor-pointer select-none rounded-lg px-1 py-1 transition-colors hover:bg-primary/5",
              highlightClass,
              isSelected && "bg-primary/12 ring-1 ring-primary/30"
            )}
            onClick={() => {
              setSelectedVerseNumbers(prev => {
                const next = new Set(prev);
                if (next.has(verseData.number)) next.delete(verseData.number);
                else next.add(verseData.number);
                return next;
              });
              setOpenMenuVerse(verseData.number);
            }}
          >
            <strong className="mr-1 inline-flex min-w-6 items-center justify-center rounded-full bg-primary/10 px-1.5 py-0.5 align-middle font-sans text-xs font-semibold tabular-nums text-primary">{verseData.number}</strong>
            {verseData.text}
            {hasReferences && <sup className="font-serif text-primary pl-1">({referenceLetter})</sup>}
          </span>
        ) : (
        <DropdownMenu open={openMenuVerse === verseData.number} onOpenChange={(open) => handleMenuOpen(open)}>
          <DropdownMenuTrigger asChild>
            <span 
              className={cn("cursor-pointer rounded-lg p-1 transition-colors hover:bg-primary/5", highlightClass, {
                'underline decoration-primary decoration-2 underline-offset-4': isSelected,
              }, isMobile && 'select-none')}
              onTouchStart={(e) => onVerseTouchStart(e, verseData.number)}
              onTouchMove={onVerseTouchMove}
              onTouchEnd={() => onVerseTouchEnd(verseData.number)}
              onClick={() => {
                 if (!isMobile) { // For desktop clicks
                    setSelectedVerseNumbers(prev => {
                        const newSet = new Set(prev);
                        if (newSet.has(verseData.number)) newSet.delete(verseData.number);
                        else newSet.add(verseData.number);
                        return newSet;
                    });
                 }
              }}
              onContextMenu={(e) => { // Desktop right-click
                e.preventDefault();
                setSelectedVerseNumbers(prev => new Set(prev).add(verseData.number));
                setOpenMenuVerse(verseData.number);
              }}
            >
              <strong className="mr-1 inline-flex min-w-6 items-center justify-center rounded-full bg-primary/10 px-1.5 py-0.5 align-middle font-sans text-xs font-semibold tabular-nums text-primary">{verseData.number}</strong>
              {verseData.text}
              {hasReferences && <sup className="font-serif text-primary pl-1">({referenceLetter})</sup>}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="center">
            {isHighlightMenuOpen ? (
                <>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()} onClick={() => setIsHighlightMenuOpen(false)} className="text-base py-3">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Volver
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {HIGHLIGHT_COLORS.map(c => (
                        <DropdownMenuItem key={c.color} onClick={() => handleHighlightClick(c.color)} className="text-base py-3">
                            <div className="w-5 h-5 rounded-full mr-3 border" style={{ backgroundColor: c.color }} />
                            {c.name}
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => handleHighlightClick(null)} className="text-base py-3">
                        Quitar resaltado
                    </DropdownMenuItem>
                </>
            ) : (
                <>
                    <DropdownMenuItem onClick={copyToClipboard} disabled={selectedVerseNumbers.size === 0} className="text-base py-3">
                        <Copy className="mr-2 h-4 w-4" /> Copiar {selectedVerseNumbers.size > 1 ? `(${selectedVerseNumbers.size})` : ''}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleSingleVerseAction(verseData.number, onCompareVerse)} disabled={selectedVerseNumbers.size !== 1} className="text-base py-3">
                        <BookOpen className="mr-2 h-4 w-4" /> Comparar Versiones
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleSingleVerseAction(verseData.number, onConcordance)} disabled={selectedVerseNumbers.size !== 1 || !hasReferences} className="text-base py-3">
                        <BookCopy className="mr-2 h-4 w-4" /> Ver Concordancia
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()} onClick={() => setIsHighlightMenuOpen(true)} disabled={selectedVerseNumbers.size === 0} className="text-base py-3">
                        <Heart className="mr-2 h-4 w-4" /> Resaltar {selectedVerseNumbers.size > 1 ? `(${selectedVerseNumbers.size})` : ''}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleShare} disabled={selectedVerseNumbers.size === 0} className="text-base py-3">
                        <Share2 className="mr-2 h-4 w-4" /> Compartir {selectedVerseNumbers.size > 1 ? `(${selectedVerseNumbers.size})` : ''}
                    </DropdownMenuItem>
                </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        )}
      </p>
    )
  }

  return (
    <Card 
      className={cn(
        "overflow-hidden [perspective:1000px]",
        isMobile
          ? "rounded-none border-0 bg-transparent shadow-none min-h-full"
          : "card-material",
      )}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div ref={contentRef} className={cn("w-full h-full [transform-style:preserve-3d]", animationClass)}>
        <CardHeader className={cn("gap-2", isMobile ? "px-5 pb-3 pt-6" : "px-8 pb-4 pt-8")}>
          <CardTitle 
             className="flex items-center gap-3 font-headline text-3xl md:text-4xl"
          >
            <span>{toTitleCase(book.name)}</span>
             <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-xl bg-primary/10 px-2 font-sans text-xl font-semibold tabular-nums text-primary md:h-12 md:min-w-12 md:text-2xl">
                {chapter}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className={cn(isMobile ? "px-5 pb-28" : "px-8 pb-10")}>
          {isLoading ? (
              <div className="space-y-4">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-6 w-5/6" />
                  <Skeleton className="h-6 w-full" />
              </div>
          ) : content.length > 0 ? (
            <div className="space-y-3 text-readable">
              {content.map(renderVerse)}
            </div>
          ) : hasError ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-4 py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
                <WifiOff className="h-7 w-7" />
              </div>
              <h3 className="text-2xl font-headline font-semibold">No pudimos cargar el capítulo</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">Revisa tu conexión e inténtalo de nuevo. Si ya lo descargaste, verifica que esta versión esté disponible sin conexión.</p>
              <Button className="mt-6 rounded-full px-5" onClick={onRetry}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Reintentar
              </Button>
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center px-4 py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                <BookOpen className="h-7 w-7" />
              </div>
              <h3 className="text-2xl font-headline font-semibold text-foreground">Contenido no disponible</h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">No encontramos texto para este capítulo en la versión seleccionada.</p>
            </div>
          )}
        </CardContent>
      </div>
      {isMobile && (
        <Drawer open={openMenuVerse !== null} onOpenChange={(open) => handleMenuOpen(open)}>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle className="text-left">
                {selectedVerseNumbers.size > 1
                  ? `${selectedVerseNumbers.size} versiculos seleccionados`
                  : openMenuVerse
                    ? `Versiculo ${openMenuVerse}`
                    : 'Versiculo'}
              </DrawerTitle>
            </DrawerHeader>
            {isHighlightMenuOpen ? (
              <>
                <div className="grid grid-cols-5 gap-3 px-4 pb-3">
                  {HIGHLIGHT_COLORS.map((highlight) => (
                    <button
                      key={highlight.color}
                      type="button"
                      className="mx-auto h-11 w-11 rounded-full border shadow-sm"
                      style={{ backgroundColor: highlight.color }}
                      onClick={() => handleHighlightClick(highlight.color)}
                      aria-label={`Resaltar en ${highlight.name}`}
                    />
                  ))}
                </div>
                <DrawerFooter>
                  <Button variant="secondary" onClick={() => handleHighlightClick(null)}>
                    Quitar resaltado
                  </Button>
                  <Button variant="ghost" onClick={() => setIsHighlightMenuOpen(false)}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Volver
                  </Button>
                </DrawerFooter>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button variant="secondary" className="h-12" onClick={copyToClipboard} disabled={selectedVerseNumbers.size === 0}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copiar
                </Button>
                <Button
                  variant="secondary"
                  className="h-12"
                  onClick={() => openMenuVerse && handleSingleVerseAction(openMenuVerse, onCompareVerse)}
                  disabled={selectedVerseNumbers.size !== 1}
                >
                  <BookOpen className="mr-2 h-4 w-4" />
                  Comparar
                </Button>
                <Button
                  variant="secondary"
                  className="h-12"
                  onClick={() => openMenuVerse && handleSingleVerseAction(openMenuVerse, onConcordance)}
                  disabled={selectedVerseNumbers.size !== 1 || !((content.find(v => v.type === 'verse' && v.number === openMenuVerse) as (VerseData & { type: 'verse' }) | undefined)?.references?.length)}
                >
                  <BookCopy className="mr-2 h-4 w-4" />
                  Concordancia
                </Button>
                <Button
                  variant="secondary"
                  className="h-12"
                  onClick={() => setIsHighlightMenuOpen(true)}
                  disabled={selectedVerseNumbers.size === 0}
                >
                  <Heart className="mr-2 h-4 w-4" />
                  Resaltar
                </Button>
                <Button variant="secondary" className="col-span-2 h-12" onClick={handleShare} disabled={selectedVerseNumbers.size === 0}>
                  <Share2 className="mr-2 h-4 w-4" />
                  Compartir
                </Button>
              </div>
            )}
          </DrawerContent>
        </Drawer>
      )}
    </Card>
  );
});

ChapterViewer.displayName = 'ChapterViewer';

    