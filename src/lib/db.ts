
// src/lib/db.ts
import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { Book, VerseData } from './bible-data';

const DB_NAME = 'bible-db';
const DB_VERSION = 4;
const BIBLE_STORE_NAME = 'bible-versions';
const DOWNLOAD_STATUS_STORE_NAME = 'download-status';
const HIGHLIGHTED_VERSES_STORE_NAME = 'highlighted-verses';
const SCOPED_HIGHLIGHTS_STORE_NAME = 'highlighted-verses-by-user';
const HIGHLIGHT_OUTBOX_STORE_NAME = 'highlight-sync-outbox';

export interface HighlightedVerse {
  id: string; // `${version}-${bookName}-${chapter}-${verse}`
  ownerId?: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  color: string;
  version: string;
  createdAt: Date;
  updatedAt?: Date;
  references?: { source: string; target: string }[];
}

export interface PendingHighlightChange {
  ownerId: string;
  id: string;
  updatedAt: string;
  deleted: boolean;
  highlight?: HighlightedVerse;
}

export interface SyncedHighlightRecord {
  id: string;
  highlight: Omit<HighlightedVerse, 'ownerId'> | null;
  updatedAt: string;
  deletedAt: string | null;
}

interface BibleDB extends DBSchema {
  [BIBLE_STORE_NAME]: {
    key: string; // Composite key: `${version}-${bookName}-${chapter}`
    value: VerseData[];
  };
  [DOWNLOAD_STATUS_STORE_NAME]: {
    key: string; // version abbreviation
    value: boolean; // true if downloaded/downloading
  };
  [HIGHLIGHTED_VERSES_STORE_NAME]: {
    key: string;
    value: HighlightedVerse;
    indexes: { 'book': string };
  };
  [SCOPED_HIGHLIGHTS_STORE_NAME]: {
    key: [string, string];
    value: HighlightedVerse;
    indexes: { 'book': string; 'ownerId': string };
  };
  [HIGHLIGHT_OUTBOX_STORE_NAME]: {
    key: [string, string];
    value: PendingHighlightChange;
    indexes: { 'ownerId': string };
  }
}

let dbPromise: Promise<IDBPDatabase<BibleDB>> | null = null;

const getDb = () => {
  if (!dbPromise) {
    dbPromise = openDB<BibleDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, _newVersion, transaction) {
        if (!db.objectStoreNames.contains(BIBLE_STORE_NAME)) {
            db.createObjectStore(BIBLE_STORE_NAME);
        }
        if (!db.objectStoreNames.contains(DOWNLOAD_STATUS_STORE_NAME)) {
            db.createObjectStore(DOWNLOAD_STATUS_STORE_NAME);
        }
        if (oldVersion < 3) {
            if (db.objectStoreNames.contains(HIGHLIGHTED_VERSES_STORE_NAME)) {
                db.deleteObjectStore(HIGHLIGHTED_VERSES_STORE_NAME);
            }
            const store = db.createObjectStore(HIGHLIGHTED_VERSES_STORE_NAME, { keyPath: 'id' });
            store.createIndex('book', 'book');
        }
        if (oldVersion < 4) {
          const scopedStore = db.createObjectStore(SCOPED_HIGHLIGHTS_STORE_NAME, {
            keyPath: ['ownerId', 'id'],
          });
          scopedStore.createIndex('book', 'book');
          scopedStore.createIndex('ownerId', 'ownerId');

          const outboxStore = db.createObjectStore(HIGHLIGHT_OUTBOX_STORE_NAME, {
            keyPath: ['ownerId', 'id'],
          });
          outboxStore.createIndex('ownerId', 'ownerId');

          if (db.objectStoreNames.contains(HIGHLIGHTED_VERSES_STORE_NAME)) {
            void transaction.objectStore(HIGHLIGHTED_VERSES_STORE_NAME).getAll().then((oldHighlights) => {
              const store = transaction.objectStore(SCOPED_HIGHLIGHTS_STORE_NAME);
              for (const highlight of oldHighlights) {
                store.put({
                  ...highlight,
                  ownerId: '',
                  updatedAt: highlight.updatedAt ?? highlight.createdAt,
                });
              }
            });
          }
        }
      },
    });
  }
  return dbPromise;
};

const getBookKey = (book: Book | string) => {
    const name = typeof book === 'string' ? book : book.name;
    return name.toLowerCase().replace(/ /g, '');
}

export const getChapterFromDb = async (version: string, book: Book, chapter: number): Promise<VerseData[] | undefined> => {
  const db = await getDb();
  const key = `${version}-${getBookKey(book)}-${chapter}`;
  return db.get(BIBLE_STORE_NAME, key);
};

export interface DownloadedSearchResult {
  book: string;
  chapter: number;
  verse: number;
  text: string;
  version: string;
}

export const searchDownloadedVerses = async (
  version: string,
  allBooks: Book[],
  query: string,
): Promise<DownloadedSearchResult[]> => {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (normalizedQuery.length < 2) return [];

  const db = await getDb();
  const tx = db.transaction(BIBLE_STORE_NAME, 'readonly');
  const store = tx.objectStore(BIBLE_STORE_NAME);
  const keys = await store.getAllKeys();
  const values = await store.getAll();
  await tx.done;

  const results: DownloadedSearchResult[] = [];
  const bookNameByKey = new Map(allBooks.map(book => [getBookKey(book), book.name]));

  keys.forEach((key, index) => {
    if (typeof key !== 'string') return;
    const prefix = `${version}-`;
    if (!key.startsWith(prefix)) return;
    const match = key.slice(prefix.length).match(/^(.+)-(\d+)$/);
    if (!match) return;
    const [, bookKey, chapterText] = match;

    const verseEntries = values[index];
    if (!Array.isArray(verseEntries)) return;

    verseEntries.forEach((entry: VerseData) => {
      if (
        entry.type === 'verse'
        && entry.text.toLocaleLowerCase().includes(normalizedQuery)
      ) {
        results.push({
          book: bookNameByKey.get(bookKey) || bookKey,
          chapter: Number(chapterText),
          verse: entry.number,
          text: entry.text,
          version,
        });
      }
    });
  });

  return results.slice(0, 50);
};

export const saveChapterToDb = async (version: string, book: Book, chapter: number, data: VerseData[]): Promise<void> => {
  const db = await getDb();
  const key = `${version}-${getBookKey(book)}-${chapter}`;
  await db.put(BIBLE_STORE_NAME, data, key);
};

export const isVersionDownloaded = async (version: string, markAsDownloading?: boolean): Promise<boolean> => {
  const db = await getDb();
  if (markAsDownloading !== undefined) {
      await db.put(DOWNLOAD_STATUS_STORE_NAME, markAsDownloading, version);
  }
  const status = await db.get(DOWNLOAD_STATUS_STORE_NAME, version);
  return !!status;
};

export const deleteVersionFromDb = async (version: string, allBooks: Book[]): Promise<void> => {
    const db = await getDb();
    const tx = db.transaction([BIBLE_STORE_NAME, DOWNLOAD_STATUS_STORE_NAME], 'readwrite');
    const bibleStore = tx.objectStore(BIBLE_STORE_NAME);
    const statusStore = tx.objectStore(DOWNLOAD_STATUS_STORE_NAME);

    const deletePromises: Promise<void>[] = [];

    for (const book of allBooks) {
        for (let chapter = 1; chapter <= book.chapters; chapter++) {
            const key = `${version}-${getBookKey(book)}-${chapter}`;
            deletePromises.push(bibleStore.delete(key));
        }
    }
    deletePromises.push(statusStore.delete(version));

    await Promise.all([...deletePromises, tx.done]);
};


// --- Highlighted Verses Functions ---

const getHighlightId = (version: string, book: string, chapter: number, verse: number) => {
    return `${version}-${getBookKey(book)}-${chapter}-${verse}`;
}

const getOwnerId = (ownerId?: string) => ownerId ?? '';

export const saveHighlightedVerse = async (
  verseInfo: Omit<HighlightedVerse, 'id' | 'createdAt' | 'updatedAt' | 'ownerId'>,
  ownerId?: string,
): Promise<void> => {
    const db = await getDb();
    const id = getHighlightId(verseInfo.version, verseInfo.book, verseInfo.chapter, verseInfo.verse);
    const scopedOwnerId = getOwnerId(ownerId);
    const transaction = db.transaction(
      [SCOPED_HIGHLIGHTS_STORE_NAME, HIGHLIGHT_OUTBOX_STORE_NAME],
      'readwrite',
    );
    const highlights = transaction.objectStore(SCOPED_HIGHLIGHTS_STORE_NAME);
    const outbox = transaction.objectStore(HIGHLIGHT_OUTBOX_STORE_NAME);
    const current = await highlights.get([scopedOwnerId, id]);
    const pending = await outbox.get([scopedOwnerId, id]);
    const previousTimes = [
      current ? new Date(current.updatedAt ?? current.createdAt).getTime() : 0,
      pending ? Date.parse(pending.updatedAt) : 0,
    ];
    const now = new Date(Math.max(Date.now(), ...previousTimes.map(time => time + 1)));
    const highlight: HighlightedVerse = {
      ...verseInfo,
      id,
      ownerId: scopedOwnerId,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    };
    highlights.put(highlight);
    outbox.put({
      ownerId: scopedOwnerId,
      id,
      updatedAt: now.toISOString(),
      deleted: false,
      highlight,
    });
    await transaction.done;
}

export const removeHighlightedVerse = async (
  version: string,
  book: string,
  chapter: number,
  verse: number,
  ownerId?: string,
): Promise<void> => {
    const db = await getDb();
    const id = getHighlightId(version, book, chapter, verse);
    const scopedOwnerId = getOwnerId(ownerId);
    const transaction = db.transaction(
      [SCOPED_HIGHLIGHTS_STORE_NAME, HIGHLIGHT_OUTBOX_STORE_NAME],
      'readwrite',
    );
    const highlights = transaction.objectStore(SCOPED_HIGHLIGHTS_STORE_NAME);
    const outbox = transaction.objectStore(HIGHLIGHT_OUTBOX_STORE_NAME);
    const current = await highlights.get([scopedOwnerId, id]);
    const pending = await outbox.get([scopedOwnerId, id]);
    highlights.delete([scopedOwnerId, id]);
    const previousTimes = [
      current ? new Date(current.updatedAt ?? current.createdAt).getTime() : 0,
      pending ? Date.parse(pending.updatedAt) : 0,
    ];
    const updatedAt = new Date(Math.max(Date.now(), ...previousTimes.map(time => time + 1)));
    outbox.put({
      ownerId: scopedOwnerId,
      id,
      updatedAt: updatedAt.toISOString(),
      deleted: true,
    });
    await transaction.done;
}

export const getHighlightForVerse = async (
  version: string,
  book: string,
  chapter: number,
  verse: number,
  ownerId?: string,
): Promise<HighlightedVerse | undefined> => {
    const db = await getDb();
    const id = getHighlightId(version, book, chapter, verse);
    return db.get(SCOPED_HIGHLIGHTS_STORE_NAME, [getOwnerId(ownerId), id]);
}

export const getAllHighlightedVerses = async (ownerId?: string): Promise<HighlightedVerse[]> => {
    const db = await getDb();
    return db.getAllFromIndex(SCOPED_HIGHLIGHTS_STORE_NAME, 'ownerId', getOwnerId(ownerId));
}

export const getHighlightedVersesForBook = async (
  bookName: string,
  ownerId?: string,
): Promise<HighlightedVerse[]> => {
    const db = await getDb();
    const verses = (await db.getAllFromIndex(SCOPED_HIGHLIGHTS_STORE_NAME, 'book', bookName))
      .filter(verse => (verse.ownerId ?? '') === getOwnerId(ownerId));
    return verses.sort((a,b) => {
        if (a.chapter !== b.chapter) return a.chapter - b.chapter;
        return a.verse - b.verse;
    });
}

export const getPendingHighlightChanges = async (ownerId: string): Promise<PendingHighlightChange[]> => {
  const db = await getDb();
  return db.getAllFromIndex(HIGHLIGHT_OUTBOX_STORE_NAME, 'ownerId', ownerId);
};

export const acknowledgeHighlightChanges = async (
  ownerId: string,
  changes: Pick<PendingHighlightChange, 'id' | 'updatedAt'>[],
): Promise<void> => {
  const db = await getDb();
  const transaction = db.transaction(HIGHLIGHT_OUTBOX_STORE_NAME, 'readwrite');
  const store = transaction.objectStore(HIGHLIGHT_OUTBOX_STORE_NAME);
  for (const change of changes) {
    const pending = await store.get([ownerId, change.id]);
    if (pending?.updatedAt === change.updatedAt) {
      store.delete([ownerId, change.id]);
    }
  }
  await transaction.done;
};

export const applySyncedHighlightRecord = async (
  ownerId: string,
  record: SyncedHighlightRecord,
): Promise<void> => {
  const db = await getDb();
  const transaction = db.transaction(SCOPED_HIGHLIGHTS_STORE_NAME, 'readwrite');
  const store = transaction.objectStore(SCOPED_HIGHLIGHTS_STORE_NAME);
  const key: [string, string] = [ownerId, record.id];
  const current = await store.get(key);
  const currentTime = current
    ? new Date(current.updatedAt ?? current.createdAt).getTime()
    : Number.NEGATIVE_INFINITY;
  const remoteTime = new Date(record.updatedAt).getTime();

  if (Number.isNaN(remoteTime) || remoteTime < currentTime) {
    await transaction.done;
    return;
  }

  if (record.deletedAt) {
    store.delete(key);
  } else if (record.highlight) {
    store.put({
      ...record.highlight,
      id: record.id,
      ownerId,
      createdAt: new Date(record.highlight.createdAt),
      updatedAt: new Date(record.updatedAt),
    });
  }
  await transaction.done;
};

export const moveGuestHighlightsToUser = async (ownerId: string): Promise<number> => {
  const db = await getDb();
  const transaction = db.transaction(
    [SCOPED_HIGHLIGHTS_STORE_NAME, HIGHLIGHT_OUTBOX_STORE_NAME],
    'readwrite',
  );
  const highlights = transaction.objectStore(SCOPED_HIGHLIGHTS_STORE_NAME);
  const outbox = transaction.objectStore(HIGHLIGHT_OUTBOX_STORE_NAME);
  const guests = await highlights.index('ownerId').getAll('');
  const guestChanges = await outbox.index('ownerId').getAll('');

  for (const guest of guests) {
    const current = await highlights.get([ownerId, guest.id]);
    const currentPending = await outbox.get([ownerId, guest.id]);
    const guestTime = new Date(guest.updatedAt ?? guest.createdAt).getTime();
    const currentTime = current
      ? new Date(current.updatedAt ?? current.createdAt).getTime()
      : Number.NEGATIVE_INFINITY;
    const pendingTime = currentPending
      ? Date.parse(currentPending.updatedAt)
      : Number.NEGATIVE_INFINITY;
    if (guestTime >= Math.max(currentTime, pendingTime)) {
      const moved: HighlightedVerse = { ...guest, ownerId };
      highlights.put(moved);
      outbox.put({
        ownerId,
        id: moved.id,
        updatedAt: (moved.updatedAt ?? moved.createdAt).toISOString(),
        deleted: false,
        highlight: moved,
      });
    }
    highlights.delete(['', guest.id]);
  }
  for (const change of guestChanges) {
    outbox.delete(['', change.id]);
  }
  await transaction.done;
  return guests.length;
};
