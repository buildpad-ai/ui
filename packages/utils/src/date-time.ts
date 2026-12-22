/**
 * One date-time format for workflow and form screens: the viewer's local
 * time zone, a fixed shape ("Dec 16, 2026, 3:20 PM GMT+8") and the zone
 * name, so a time is never ambiguous and two screens never disagree.
 *
 * @package @buildpad/utils
 */

export const LOCAL_DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
};

/** The viewer's time zone (browser/runtime), or undefined when unknown. */
export function localTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Format a timestamp in the viewer's local time zone with the zone hint.
 * Returns '' for an empty or invalid value. `timeZone` overrides the zone
 * (tests).
 */
export function formatLocalDateTime(
  value: string | number | Date | null | undefined,
  locale?: string,
  timeZone: string | undefined = localTimeZone(),
): string {
  if (value == null || value === '') return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const options = { ...LOCAL_DATE_TIME_OPTIONS, ...(timeZone ? { timeZone } : {}) };
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }
}
