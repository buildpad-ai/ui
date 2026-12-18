import type { Meta, StoryObj } from '@storybook/react';
import { ExportButton } from './ExportButton';

/**
 * ExportButton calls `POST /api/utils/export/:collection` and downloads the
 * stored file. Against a live Engine (the DaaS storybook) pick a collection
 * the signed-in user can read.
 */
const meta: Meta<typeof ExportButton> = {
  title: 'Collections/ExportButton',
  component: ExportButton,
  args: { collection: 'fb_submissions' },
};
export default meta;

type Story = StoryObj<typeof ExportButton>;

export const Default: Story = {};
export const CsvOnlyFiltered: Story = {
  args: { formats: ['csv'], fields: ['id'], filter: { id: { _nnull: true } }, sort: ['-id'], limit: 100 },
};
