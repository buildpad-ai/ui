/**
 * Files libraryScope="related" (FB-04): "Add Existing" offers only the user's
 * own uploads and files attached to records they can read, with no folder
 * browsing; the default still browses the library.
 */
import React from 'react';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { Files, RELATED_JUNCTION_LIMIT } from '../files/Files';
import { daasAPI } from '@buildpad/hooks';

const mockFetchFiles = jest.fn(async (_p: unknown) => ({ files: [], total: 0 }));
const picker: { props: any } = { props: null };

jest.mock('@buildpad/hooks', () => ({
  ...jest.requireActual('@buildpad/hooks'),
  useFiles: () => ({ uploadFiles: jest.fn(), fetchFiles: mockFetchFiles }),
  useFolders: () => ({ fetchFolders: jest.fn() }),
  daasAPI: {
    getFile: jest.fn(),
    getMe: jest.fn(async () => ({ id: 'me-1' })),
    checkPermission: jest.fn(async () => true),
    getItems: jest.fn(async () => [{ daas_files_id: 'f-a' }, { daas_files_id: { id: 'f-b' } }, { daas_files_id: 'f-a' }]),
    createItem: jest.fn(),
    deleteItem: jest.fn(),
  },
}));

jest.mock('../upload', () => ({
  __esModule: true,
  describeFileRejections: () => '',
  FileThumbnail: () => null,
  LibraryPickerModal: (props: any) => {
    picker.props = props;
    return null;
  },
}));

const junctionConfig = { junctionCollection: 'apps_files', junctionFieldCurrent: 'apps_id', junctionFieldRelated: 'daas_files_id' };
const renderIt = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>);

beforeEach(() => {
  mockFetchFiles.mockClear();
  picker.props = null;
});

test('related scope: filters to my uploads or files on records I can read, no folders', async () => {
  await act(async () => {
    renderIt(<Files value={[]} libraryScope="related" junctionConfig={junctionConfig} />);
  });
  fireEvent.click(await screen.findByText('Add Existing'));
  await waitFor(() => expect(picker.props?.opened).toBe(true));
  expect(picker.props.onFetchFolders).toBeUndefined();
  await act(async () => {
    await picker.props.onFetchFiles({ page: 1, limit: 24, search: '' });
  });
  expect(mockFetchFiles).toHaveBeenCalledWith(
    expect.objectContaining({
      filter: { _or: [{ uploaded_by: { _eq: 'me-1' } }, { id: { _in: ['f-a', 'f-b'] } }] },
    }),
  );
  // The junction lookup is capped so the `_in` list stays a sane URL length.
  expect(RELATED_JUNCTION_LIMIT).toBe(200);
  expect(daasAPI.getItems).toHaveBeenCalledWith(
    'apps_files',
    expect.objectContaining({ limit: 200, filter: { daas_files_id: { _nnull: true } } }),
  );
});

test('default scope browses the whole library (as before)', async () => {
  await act(async () => {
    renderIt(<Files value={[]} junctionConfig={junctionConfig} />);
  });
  fireEvent.click(await screen.findByText('Add Existing'));
  await waitFor(() => expect(picker.props?.opened).toBe(true));
  expect(picker.props.onFetchFolders).toBeDefined();
  await act(async () => {
    await picker.props.onFetchFiles({ page: 1, limit: 24, search: '' });
  });
  expect(mockFetchFiles.mock.calls[0][0]).not.toHaveProperty('filter');
});
