'use client';

import { configTransfer, type ConfigTransferClient } from '@buildpad/services';

/**
 * `useConfigTransfer`: the project's configuration export / import client
 * (`configTransfer` in @buildpad/services, SG Enable FB-15).
 *
 * @package @buildpad/hooks
 */

export {
  importRequestFromExport,
  type ConfigRevision,
  type ConfigRevisionSummary,
  type ImportedConfigRevision,
  type ConfigPlan,
  type ConfigPlanEntry,
  type ConfigImportRun,
  type ConfigImportState,
  type ConfigRunOptions,
} from '@buildpad/services';

export type UseConfigTransferReturn = ConfigTransferClient;

export function useConfigTransfer(): UseConfigTransferReturn {
  return configTransfer;
}
