/**
 * Lê arquivos soltos (drag & drop) incluindo pastas, percorrendo as subpastas.
 * Cada arquivo de dentro de uma pasta recebe o caminho relativo (ex.: "Campanha/img/a.png").
 */

type FileWithPath = File & { _relPath?: string };

export const getFileRelativePath = (file: File): string =>
  (file as FileWithPath)._relPath || file.webkitRelativePath || file.name;

/** Pasta onde o arquivo vive dentro do que foi enviado ("" se for um arquivo solto). */
export const getFileRelativeDir = (file: File): string => {
  const parts = getFileRelativePath(file).split('/').filter(Boolean);
  return parts.slice(0, -1).join('/');
};

const readAllEntries = (reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> =>
  new Promise((resolve, reject) => {
    const all: FileSystemEntry[] = [];
    const readBatch = () =>
      reader.readEntries((batch) => {
        if (batch.length === 0) return resolve(all);
        all.push(...batch);
        readBatch(); // readEntries devolve em lotes (~100): repete até esvaziar
      }, reject);
    readBatch();
  });

const entryToFile = (entry: FileSystemFileEntry): Promise<File> =>
  new Promise((resolve, reject) => entry.file(resolve, reject));

const walkEntry = async (entry: FileSystemEntry, out: File[]): Promise<void> => {
  if (entry.isFile) {
    try {
      const file = (await entryToFile(entry as FileSystemFileEntry)) as FileWithPath;
      const path = entry.fullPath.replace(/^\//, '');
      if (path.includes('/')) file._relPath = path;
      out.push(file);
    } catch (err) {
      console.warn('Não foi possível ler o arquivo:', entry.fullPath, err);
    }
    return;
  }
  if (entry.isDirectory) {
    const children = await readAllEntries((entry as FileSystemDirectoryEntry).createReader());
    for (const child of children) await walkEntry(child, out);
  }
};

export const collectDroppedFiles = async (dataTransfer: DataTransfer): Promise<File[]> => {
  const items = Array.from(dataTransfer.items || []);
  const hasEntrySupport = items.length > 0 && typeof items[0].webkitGetAsEntry === 'function';
  if (!hasEntrySupport) return Array.from(dataTransfer.files || []);

  // As entries precisam ser pegas de forma síncrona, antes de qualquer await
  const entries = items
    .filter((i) => i.kind === 'file')
    .map((i) => i.webkitGetAsEntry())
    .filter((e): e is FileSystemEntry => Boolean(e));

  const out: File[] = [];
  for (const entry of entries) await walkEntry(entry, out);
  return out;
};
