import type { Meta, StoryObj } from '@storybook/react';
import { RevisionHistory } from './RevisionHistory';

/**
 * RevisionHistory reads `/api/revisions` for one item. Against a live backend
 * (the DaaS storybook) pick a collection and item id that have revisions.
 */
const meta: Meta<typeof RevisionHistory> = {
  title: 'Collections/RevisionHistory',
  component: RevisionHistory,
  args: { collection: 'fb_submissions', itemId: 1, limit: 20 },
};
export default meta;

type Story = StoryObj<typeof RevisionHistory>;

export const Default: Story = {};
export const WithoutTitle: Story = { args: { hideTitle: true } };
