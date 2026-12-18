/**
 * FB-04: the Upload interface (used by the `file` field) refuses files the
 * field's limits do not allow before calling the uploader, and says why.
 */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { Upload, describeFileRejections } from '../upload';
import { defaultTranslations } from '@buildpad/utils';

const strings = defaultTranslations.interfaces.upload.notifications.rejected;

describe('Upload file limits', () => {
  test('uploads only the files within the limits', async () => {
    const onUploadFiles = jest.fn(async (files: File[]) =>
      files.map((f, i) => ({
        id: `u${i}`,
        filename_disk: f.name,
        filename_download: f.name,
        type: f.type,
        filesize: f.size,
        uploaded_on: '2024-01-01',
        uploaded_by: 'u1',
      })),
    );
    const onInput = jest.fn();
    let container!: HTMLElement;
    await act(async () => {
      ({ container } = render(
        <MantineProvider>
          <Notifications />
          <Upload
            multiple
            accept="image/*"
            maxSize={50}
            maxFiles={2}
            existingCount={1}
            fromUrl={false}
            fromLibrary={false}
            onUploadFiles={onUploadFiles}
            onInput={onInput}
          />
        </MantineProvider>,
      ));
    });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const a = new File(['x'], 'a.png', { type: 'image/png' });
    const b = new File(['y'], 'b.png', { type: 'image/png' });
    const doc = new File(['z'], 'c.pdf', { type: 'application/pdf' });
    const big = new File(['x'.repeat(100)], 'd.png', { type: 'image/png' });
    await act(async () => {
      fireEvent.change(input, { target: { files: [doc, big, a, b] } });
    });
    // One more file fits (max 2, one held already).
    expect(onUploadFiles).toHaveBeenCalledWith([a], expect.anything());
  });

  test('describes each kind of refusal once', () => {
    const text = describeFileRejections(
      strings,
      [
        { name: 'c.pdf', reason: 'type' },
        { name: 'd.png', reason: 'size' },
        { name: 'b.png', reason: 'count' },
        { name: 'e.png', reason: 'count' },
      ],
      { accept: 'image/*', maxSize: 10 * 1024 * 1024, maxFiles: 2 },
    );
    expect(text).toBe(
      '"c.pdf" is not an allowed type (image/*). "d.png" is larger than 10 MB. At most 2 file(s) can be added.',
    );
  });
});
