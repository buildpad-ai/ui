'use client';

/**
 * The SYSTEM badge of a system-managed cron job (`managed_by` set, e.g. the
 * Engine's "Workflow timers" job). Such a job cannot be edited, deactivated or
 * deleted; Run Now and clone stay allowed. Draws nothing for an ordinary job.
 */

import React from 'react';
import { Badge, Tooltip } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import { isManagedCronJob, type CronJobRecord } from '@buildpad/types';
import { interpolate, type CronTranslations, type DeepPartial } from '@buildpad/utils';

export interface CronManagedBadgeProps {
  job: Pick<CronJobRecord, 'managed_by'> | null | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  translations?: DeepPartial<CronTranslations>;
}

export const CronManagedBadge: React.FC<CronManagedBadgeProps> = ({ job, size = 'xs', translations }) => {
  const t = useBuildpadTranslations((d) => d.cron, translations);
  if (!isManagedCronJob(job)) return null;
  return (
    <Tooltip label={interpolate(t.managed.tooltip, { managedBy: job?.managed_by ?? '' })} withArrow multiline w={280}>
      <Badge
        size={size}
        color="violet"
        variant="light"
        leftSection={<IconLock size={10} />}
        style={{ flexShrink: 0 }}
        data-testid="cron-managed-badge"
      >
        {t.managed.badge}
      </Badge>
    </Tooltip>
  );
};

export default CronManagedBadge;
