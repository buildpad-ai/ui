import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Group, Stack, Text, Paper, Badge, Tooltip, Pagination, Menu, ActionIcon, Loader } from '@mantine/core';
import { IconTrash, IconDownload, IconExternalLink, IconDotsVertical, IconUpload, IconFolderOpen } from '@tabler/icons-react';
import { describeFileRejections, FileThumbnail, LibraryPickerModal, type FileUpload } from '../upload';
import { notifications } from '@mantine/notifications';
import '../upload/Upload.css';
import { daasAPI, type DaaSFile } from '@buildpad/hooks';
import { useFiles, useFolders } from '@buildpad/hooks';
import { checkFileLimits, isNewItem, type DeepPartial, type InterfacesTranslations } from '@buildpad/utils';
import { useBuildpadTranslations } from '@buildpad/services';
import { useSavedByItemHost } from '@buildpad/services/relational-ui-context';

/**
 * Convert DaaSFile to FileUpload type (adds fallback for nullable fields)
 */
function toFileUpload(file: DaaSFile): FileUpload {
  return {
    id: file.id,
    filename_download: file.filename_download,
    filename_disk: file.filename_disk || file.filename_download,
    type: file.type || 'application/octet-stream',
    filesize: file.filesize,
    width: file.width ?? undefined,
    height: file.height ?? undefined,
    title: file.title ?? undefined,
    description: file.description ?? undefined,
    folder: file.folder ?? undefined,
    uploaded_on: file.uploaded_on || new Date().toISOString(),
    uploaded_by: file.uploaded_by || 'unknown',
    modified_on: file.modified_on,
  };
}

/** Most junction rows `libraryScope="related"` reads: their file ids go into one `_in` filter, which must stay a sane URL length. */
export const RELATED_JUNCTION_LIMIT = 200;

export interface FilesProps {
  value?: Array<string | FileUpload> | null;
  onChange?: (value: Array<string> | null) => void;
  label?: string;
  /** Validation message. Shown under the field: VForm draws no copy of its own. */
  error?: string;
  placeholder?: string;
  disabled?: boolean;
  readonly?: boolean;
  /**
   * camelCase alias for `readonly`. This is the casing @buildpad/ui-form passes,
   * so it must be accepted here or the read-only affordances are unreachable.
   */
  readOnly?: boolean;
  enableCreate?: boolean;
  enableSelect?: boolean;
  folder?: string;
  /** Files per page of the list (not a cap on the files held; see `maxFiles`). */
  limit?: number;
  /** Allowed types (MIME types or extensions, comma-separated). Other files are refused before upload. */
  accept?: string;
  /** Largest file accepted, in bytes. Larger files are refused before upload. */
  maxSize?: number;
  /** Most files the field holds. Once reached, adding is turned off; extra files are refused before upload. */
  maxFiles?: number;
  /**
   * What "Add Existing" offers. `'all'` (default): the file library.
   * `'related'`: only files the user uploaded, plus files attached (through
   * `junctionConfig`) to records the user can read — no library browse.
   * This narrows the picker only (UX): it is not access control, the
   * backend's daas_files permissions still decide what a user may read.
   * At most RELATED_JUNCTION_LIMIT junction rows are looked at.
   */
  libraryScope?: 'all' | 'related';
  collection?: string;
  field?: string;
  /** Primary key of the parent item - used to fetch junction table data for M2M */
  primaryKey?: string | number;
  /** Junction table configuration - if provided, fetches files from junction table */
  junctionConfig?: {
    junctionCollection: string;
    junctionFieldCurrent: string;
    junctionFieldRelated: string;
  };
  /** Per-instance overrides of the dictionary strings (`interfaces.files`) */
  translations?: DeepPartial<InterfacesTranslations['files']>;
}

export const Files: React.FC<FilesProps> = ({
  value,
  onChange,
  label,
  error,
  placeholder,
  disabled = false,
  readonly: readonlyProp = false,
  readOnly: readOnlyProp = false,
  enableCreate = true,
  enableSelect = true,
  folder,
  limit = 15,
  accept,
  maxSize,
  maxFiles,
  libraryScope = 'all',
  collection,
  field,
  primaryKey,
  junctionConfig,
  translations,
}) => {
  // Accept either casing — @buildpad/ui-form passes camelCase `readOnly`.
  const readonly = readonlyProp || readOnlyProp;
  const t = useBuildpadTranslations((d) => d.interfaces.files, translations);
  // Inside the CollectionForm that saves this item, changes are staged: the
  // form writes the junction rows on Save (after creating a new item), and
  // Cancel undoes them. Written at once here, an Add Existing or a removal
  // could not be cancelled, and the picks on a new item were lost (there was
  // no item to link them to, and the form left this field out of its POST).
  const savedByHost = useSavedByItemHost(collection, primaryKey);
  // Local state for hydrated files
  const [files, setFiles] = useState<FileUpload[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [junctionLoaded, setJunctionLoaded] = useState(false);
  
  // Library picker state (search/pagination live inside LibraryPickerModal)
  const [libraryOpen, setLibraryOpen] = useState(false);
  
  // Permissions
  const [createAllowed, setCreateAllowed] = useState(true);
  const [selectAllowed, setSelectAllowed] = useState(true);
  const [deleteAllowed, setDeleteAllowed] = useState(true);
  
  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hydratedIdsRef = useRef<Set<string>>(new Set());

  // API hooks
  const { uploadFiles, fetchFiles } = useFiles();
  const { fetchFolders } = useFolders();

  // Extract file ID from various formats (string, object, junction table format)
  const extractFileId = useCallback((item: unknown): string | null => {
    if (!item) return null;
    if (typeof item === 'string') return item;
    if (typeof item === 'number') return String(item);
    if (typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      // Junction table format: { daas_files_id: 'file-id' }
      if (obj.daas_files_id) {
        if (typeof obj.daas_files_id === 'string') return obj.daas_files_id;
        if (typeof obj.daas_files_id === 'object' && obj.daas_files_id) {
          return (obj.daas_files_id as Record<string, unknown>).id as string;
        }
      }
      // Direct format: { id: 'file-id' }
      if (obj.id) return obj.id as string;
    }
    return null;
  }, []);

  // Check if item is already a hydrated file object
  const isHydratedFile = useCallback((item: unknown): item is FileUpload => {
    if (!item || typeof item !== 'object') return false;
    const obj = item as Record<string, unknown>;
    return !!(obj.id && (obj.filename_download || obj.filename_disk));
  }, []);

  // Fetch files from junction table when we have a primaryKey and junction config
  useEffect(() => {
    // Only fetch if we have the necessary info and haven't loaded yet
    if (isNewItem(primaryKey) || junctionLoaded) {
      return;
    }

    // Try to infer junction config from field name if not provided
    // Convention: {collection}_daas_files (e.g., interfaces_daas_files)
    const jc = junctionConfig || (collection && field ? {
      junctionCollection: `${collection}_daas_files`,
      junctionFieldCurrent: `${collection}_id`,
      junctionFieldRelated: 'daas_files_id',
    } : null);

    if (!jc) return;

    const fetchJunctionFiles = async () => {
      setLoading(true);
      try {
        // Fetch junction table records for this item
        const junctionData = await daasAPI.getItems<Record<string, unknown>>(jc.junctionCollection, {
          filter: { [jc.junctionFieldCurrent]: { _eq: primaryKey } },
          limit: 100,
        });
        
        if (!junctionData || junctionData.length === 0) {
          setFiles([]);
          setJunctionLoaded(true);
          return;
        }

        // Extract file IDs from junction records
        const fileIds = junctionData
          .map((j: Record<string, unknown>) => extractFileId(j))
          .filter(Boolean) as string[];

        if (fileIds.length === 0) {
          setFiles([]);
          setJunctionLoaded(true);
          return;
        }

        // Fetch actual file data
        const hydratedFiles: FileUpload[] = [];
        for (const fileId of fileIds) {
          try {
            const file = await daasAPI.getFile(fileId);
            if (file) {
              hydratedFiles.push(toFileUpload(file));
              hydratedIdsRef.current.add(fileId);
            }
          } catch (err) {
            console.error('Failed to fetch file:', fileId, err);
          }
        }

        setFiles(hydratedFiles);
        setJunctionLoaded(true);

        // Notify parent of the loaded values (file IDs)
        if (onChange && hydratedFiles.length > 0) {
          onChange(hydratedFiles.map(f => f.id));
        }
      } catch (err) {
        console.error('Failed to fetch junction files:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchJunctionFiles();
  }, [primaryKey, collection, field, junctionConfig, junctionLoaded, extractFileId, onChange]);

  // Hydrate value to FileUpload[] - runs when value prop changes
  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      const arr = Array.isArray(value) ? value : [];
      
      if (arr.length === 0) {
        // Don't clear files if we haven't loaded junction data yet
        if (junctionLoaded || isNewItem(primaryKey)) {
          setFiles([]);
          hydratedIdsRef.current.clear();
        }
        return;
      }

      // Check if we need to hydrate
      const currentIds = arr.map(extractFileId).filter(Boolean) as string[]; // NOSONAR: extractFileId takes a single arg, no index/array arity bug
      
      // If all IDs are already hydrated, skip
      const allHydrated = currentIds.every(id => hydratedIdsRef.current.has(id));
      if (allHydrated && files.length === currentIds.length) {
        return;
      }

      setLoading(true);

      try {
        const results: FileUpload[] = [];

        for (const item of arr) {
          // If already hydrated, use it directly
          if (isHydratedFile(item)) {
            results.push(item);
            hydratedIdsRef.current.add(item.id);
            continue;
          }

          // Check junction table format with nested file object
          if (typeof item === 'object' && item !== null) {
            const obj = item as Record<string, unknown>;
            if (obj.daas_files_id && isHydratedFile(obj.daas_files_id)) {
              results.push(obj.daas_files_id as FileUpload);
              hydratedIdsRef.current.add((obj.daas_files_id as FileUpload).id);
              continue;
            }
          }

          // Need to fetch from API
          const fileId = extractFileId(item);
          if (fileId) {
            // Check if already in our current files
            const existing = files.find(f => f.id === fileId);
            if (existing) {
              results.push(existing);
              continue;
            }

            try {
              const file = await daasAPI.getFile(fileId);
              if (!cancelled) {
                results.push(toFileUpload(file));
                hydratedIdsRef.current.add(fileId);
              }
            } catch (err) {
              console.error('Failed to fetch file:', fileId, err);
              // Create stub for failed fetch
              results.push({
                id: fileId,
                filename_disk: fileId,
                filename_download: fileId,
                type: 'application/octet-stream',
                filesize: 0,
                uploaded_on: new Date().toISOString(),
                uploaded_by: 'system',
              });
            }
          }
        }

        if (!cancelled) {
          setFiles(results);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    hydrate();

    return () => {
      cancelled = true;
    };
    // Note: We intentionally omit 'files' from deps to avoid infinite loops
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, extractFileId, isHydratedFile, junctionLoaded, primaryKey]);

  // Check permissions on mount
  useEffect(() => {
    const checkPermissions = async () => {
      try {
        const [canCreate, canRead, canDelete] = await Promise.all([
          daasAPI.checkPermission('daas_files', 'create'),
          daasAPI.checkPermission('daas_files', 'read'),
          daasAPI.checkPermission('daas_files', 'delete'),
        ]);
        setCreateAllowed(canCreate);
        setSelectAllowed(canRead);
        setDeleteAllowed(canDelete);
      } catch {
        setCreateAllowed(true);
        setSelectAllowed(true);
        setDeleteAllowed(true);
      }
    };
    checkPermissions();
  }, []);

  // Pagination - ensure limit is valid
  const effectiveLimit = limit && limit > 0 ? limit : 15;
  const totalItemCount = files.length;
  const pageCount = Math.max(1, Math.ceil(totalItemCount / effectiveLimit));
  const pagedFiles = useMemo(() => {
    const start = (page - 1) * effectiveLimit;
    return files.slice(start, start + effectiveLimit);
  }, [files, page, effectiveLimit]);

  // Get the junction config (either provided or inferred)
  const getJunctionConfig = useCallback(() => {
    if (junctionConfig) return junctionConfig;
    if (collection && field) {
      return {
        junctionCollection: `${collection}_daas_files`,
        junctionFieldCurrent: `${collection}_id`,
        junctionFieldRelated: 'daas_files_id',
      };
    }
    return null;
  }, [junctionConfig, collection, field]);

  // Sync junction table with current files
  const syncJunctionTable = useCallback(async (newFiles: FileUpload[]) => {
    // Only sync if we have a primary key (existing record) and junction config
    if (isNewItem(primaryKey)) {
      return;
    }

    const jc = getJunctionConfig();
    if (!jc) return;

    const newFileIds = new Set(newFiles.map(f => f.id));
    const currentFileIds = new Set(files.map(f => f.id));

    try {
      // Find files to add (in newFiles but not in current)
      const toAdd = newFiles.filter(f => !currentFileIds.has(f.id));
      
      // Find files to remove (in current but not in newFiles)
      const toRemove = files.filter(f => !newFileIds.has(f.id));

      // Add new junction records
      for (let i = 0; i < toAdd.length; i++) {
        const file = toAdd[i];
        await daasAPI.createItem(jc.junctionCollection, {
          [jc.junctionFieldCurrent]: primaryKey,
          [jc.junctionFieldRelated]: file.id,
        });
      }

      // Remove junction records for removed files
      for (const file of toRemove) {
        // Find and delete the junction record
        const junctionRecords = await daasAPI.getItems<{ id?: string | number }>(jc.junctionCollection, {
          filter: {
            [jc.junctionFieldCurrent]: { _eq: primaryKey },
            [jc.junctionFieldRelated]: { _eq: file.id },
          },
          limit: 1,
        });
        
        for (const record of junctionRecords) {
          if (record.id) {
            await daasAPI.deleteItem(jc.junctionCollection, record.id);
          }
        }
      }

    } catch (err) {
      console.error('[Files] Failed to sync junction table:', err);
    }
  }, [primaryKey, files, getJunctionConfig]);

  // Emit change to parent
  const emitChange = useCallback((newFiles: FileUpload[]) => {
    // Sync junction table for M2M relationship (for existing records), unless
    // the form that saves this item writes it on Save.
    if (!savedByHost) syncJunctionTable(newFiles);
    
    // Update local state immediately
    setFiles(newFiles);
    // Update hydrated IDs ref
    hydratedIdsRef.current = new Set(newFiles.map(f => f.id));
    // Notify parent with just IDs
    onChange?.(newFiles.length > 0 ? newFiles.map(f => f.id) : null);
  }, [onChange, syncJunctionTable, savedByHost]);

  // Remove a file
  const handleRemove = useCallback((id: string) => {
    if (readonly || disabled) return;
    const newFiles = files.filter(f => f.id !== id);
    emitChange(newFiles);
  }, [files, emitChange, readonly, disabled]);

  // The field's limits (type, size, count), checked before anything is
  // uploaded or linked. Returns the files that may be added.
  const tUpload = useBuildpadTranslations((d) => d.interfaces.upload);
  const fileLimits = useMemo(() => ({ accept, maxSize, maxFiles }), [accept, maxSize, maxFiles]);
  const withinLimits = useCallback(
    <F extends { name: string; type?: string; size: number }>(picked: F[]): F[] => {
      const { accepted, rejected } = checkFileLimits(picked, fileLimits, files.length);
      if (rejected.length > 0) {
        notifications.show({
          title: tUpload.notifications.rejected.title,
          message: describeFileRejections(tUpload.notifications.rejected, rejected, fileLimits),
          color: 'red',
        });
      }
      return accepted;
    },
    [fileLimits, files.length, tUpload],
  );
  const atMaxFiles = maxFiles != null && maxFiles > 0 && files.length >= maxFiles;

  // Add files (from upload or library selection)
  const handleAddFiles = useCallback((newFiles: FileUpload[]) => {
    // Merge with existing, dedupe by id
    const existingIds = new Set(files.map(f => f.id));
    const toAdd = newFiles.filter(f => !existingIds.has(f.id));
    const merged = [...files, ...toAdd];
    emitChange(merged);
  }, [files, emitChange]);

  // Native file upload
  const handleFileInputChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const allowed = withinLimits(Array.from(fileList));
    if (allowed.length === 0) {
      e.target.value = '';
      return;
    }

    try {
      const uploaded = await uploadFiles(allowed, { folder });
      handleAddFiles(uploaded);
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      e.target.value = '';
    }
  }, [uploadFiles, folder, handleAddFiles, withinLimits]);

  // Open library picker. The picker owns its own search/pagination state and
  // fetching, so this only flips it open.
  const handleOpenLibrary = useCallback(() => {
    setLibraryOpen(true);
  }, []);

  // `libraryScope="related"`: the files the user uploaded, or that are
  // attached to records of this field the user can read (the junction rows
  // they may read). Worked out once per opening of the picker; a failure is
  // shown in the picker, never widened to the whole library.
  const relatedFilterRef = useRef<Promise<Record<string, unknown>> | null>(null);
  useEffect(() => {
    if (libraryOpen) relatedFilterRef.current = null;
  }, [libraryOpen]);
  const relatedFilter = useCallback(() => {
    relatedFilterRef.current ??= (async () => {
      const me = await daasAPI.getMe({ fields: ['id'] });
      const or: Record<string, unknown>[] = [{ uploaded_by: { _eq: me.id } }];
      if (junctionConfig) {
        const rows = await daasAPI.getItems<Record<string, unknown>>(junctionConfig.junctionCollection, {
          fields: [junctionConfig.junctionFieldRelated],
          filter: { [junctionConfig.junctionFieldRelated]: { _nnull: true } },
          limit: RELATED_JUNCTION_LIMIT,
        });
        const ids = [
          ...new Set(
            rows.map((row) => extractFileId(row[junctionConfig.junctionFieldRelated])).filter((id): id is string => !!id),
          ),
        ];
        if (ids.length > 0) or.push({ id: { _in: ids } });
      }
      return { _or: or };
    })();
    const pending = relatedFilterRef.current;
    // A failed lookup is retried on the next page request.
    pending.catch(() => {
      if (relatedFilterRef.current === pending) relatedFilterRef.current = null;
    });
    return pending;
  }, [junctionConfig, extractFileId]);

  // Page fetcher handed to the shared picker.
  const handleFetchLibraryFiles = useCallback(
    async (params: { page: number; limit: number; search: string; folder?: string }) =>
      fetchFiles({
        page: params.page,
        limit: params.limit,
        search: params.search,
        folder: params.folder,
        ...(libraryScope === 'related' ? { filter: await relatedFilter() } : {}),
      }),
    [fetchFiles, libraryScope, relatedFilter]
  );

  // Folder browsing for the picker.
  const handleFetchLibraryFolders = useCallback(
    (params: { parent: string | null; search?: string }) =>
      fetchFolders({ parent: params.parent, search: params.search }),
    [fetchFolders]
  );

  // Select file from library
  const handleSelectFromLibrary = useCallback((file: FileUpload) => {
    const ok = withinLimits([{ name: file.filename_download, type: file.type ?? undefined, size: file.filesize ?? 0 }]);
    if (ok.length > 0) handleAddFiles([file]);
    setLibraryOpen(false);
  }, [handleAddFiles, withinLimits]);

  // Render file item
  const renderFileItem = (file: FileUpload) => (
    <Paper
      key={file.id}
      withBorder
      p="sm"
      style={{
        borderRadius: 0,
        marginTop: -1,
      }}
    >
      <Group gap="sm" align="center" wrap="nowrap">
        {/* Thumbnail for images, category icon otherwise — previously every
            attached file rendered as a folder glyph regardless of its type. */}
        <div className="library-row-thumb" data-testid="files-item-thumb">
          <FileThumbnail file={file} size={32} />
        </div>

        {/* File name */}
        <Text size="sm" style={{ flex: 1, minWidth: 0 }} truncate>
          {file.title || file.filename_download || file.filename_disk || file.id}
        </Text>

        {/* Actions */}
        {!readonly && (
          <Group gap={4}>
            <Tooltip label={t.actions.remove}>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                onClick={() => handleRemove(file.id)}
                disabled={!deleteAllowed || disabled}
                aria-label={t.actions.removeFile}
              >
                <IconTrash size={16} />
              </ActionIcon>
            </Tooltip>

            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  aria-label={t.actions.moreOptions}
                >
                  <IconDotsVertical size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  leftSection={<IconExternalLink size={14} />}
                  component="a"
                  href={`/api/assets/${file.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.actions.openInNewTab}
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconDownload size={14} />}
                  component="a"
                  href={`/api/assets/${file.id}?download=true`}
                  download={file.filename_download || file.id}
                >
                  {t.actions.downloadFile}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        )}
      </Group>
    </Paper>
  );

  return (
    <Stack gap="xs">
      {/* Label */}
      {label && (
        <Group gap={6} align="center">
          <Text fw={500} size="sm">{label}</Text>
          {readonly && <Badge size="xs" variant="light">{t.readOnly}</Badge>}
        </Group>
      )}

      {/* Loading state */}
      {loading && (
        <Paper withBorder p="md">
          <Group justify="center">
            <Loader size="sm" />
            <Text size="sm" c="dimmed">{t.loading}</Text>
          </Group>
        </Paper>
      )}

      {/* Empty state */}
      {!loading && totalItemCount === 0 && (
        <Paper withBorder p="md">
          <Text size="sm" c="dimmed">{placeholder ?? t.placeholder}</Text>
        </Paper>
      )}

      {/* File list */}
      {!loading && totalItemCount > 0 && (
        <Stack gap={0}>
          {pagedFiles.map(renderFileItem)}
          
          {pageCount > 1 && (
            <Group justify="flex-end" mt="xs">
              <Pagination total={pageCount} value={page} onChange={setPage} size="sm" />
            </Group>
          )}
        </Stack>
      )}

      {/* Action buttons */}
      {!readonly && (
        <Group mt="xs">
          {enableCreate && createAllowed && !disabled && !atMaxFiles && (
            <Button
              leftSection={<IconUpload size={16} />}
              onClick={() => fileInputRef.current?.click()}
            >
              {t.uploadFile}
            </Button>
          )}
          {enableSelect && selectAllowed && !disabled && !atMaxFiles && (
            <Button
              variant="default"
              leftSection={<IconFolderOpen size={16} />}
              onClick={handleOpenLibrary}
            >
              {t.addExisting}
            </Button>
          )}
        </Group>
      )}

      {error && (
        <Text size="xs" c="red" role="alert" data-testid="files-error">
          {error}
        </Text>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple={maxFiles !== 1}
        accept={accept}
        hidden
        onChange={handleFileInputChange}
      />

      {/* Library picker — shared implementation (search, pagination,
          thumbnails, grid/list) from the upload interface. */}
      <LibraryPickerModal
        opened={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={handleSelectFromLibrary}
        folder={folder}
        onFetchFiles={handleFetchLibraryFiles}
        // No folder browsing over a scoped list.
        onFetchFolders={libraryScope === 'related' ? undefined : handleFetchLibraryFolders}
      />
    </Stack>
  );
};

export default Files;
