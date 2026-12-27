import { Config, EventProps, LocaleStrings } from '../types/types';
import { eventTimeLabel, formatEventTime } from './displayOptions';

/**
 * Generates the tooltip content for a calendar event.
 *
 * @param {Object} event - The event object.
 * @param {boolean} isMultiDay - Indicates if the event spans multiple days.
 * @param {boolean} isStart - Indicates if the event is the start of a multi-day event.
 * @param {boolean} isEnd - Indicates if the event is the end of a multi-day event.
 * @param {Object} [strings] - Locale strings used for the tooltip labels.
 * @returns {string} - tooltip content
 */

function generateTooltipContent(
  event: EventProps,
  isMultiDay: boolean,
  isStart: boolean,
  isEnd: boolean,
  strings?: LocaleStrings | Partial<Config>
): string {
  const config = strings as Partial<Config> | undefined;
  const allDay = strings?.all_day || 'All day';
  const start = () => `${strings?.tooltip_start || 'Start'}: ${formatEventTime(event.start, config)}`;
  const end = () => `${strings?.tooltip_end || 'End'}: ${formatEventTime(event.end, config)}`;
  const timeDisplay = !isMultiDay
    ? eventTimeLabel(event, config)
    : isStart
      ? start()
      : isEnd
        // The last day has only the end to show: without it, say when it began.
        ? config?.displayEventEnd === false ? start() : end()
        : allDay;

  const displayTitle = event.title;

  const resourcesInfo = event.resources && event.resources.length > 0
    ? `\n\n: ${event.resources.map((r: { name?: string }) => r.name).join(', ')}`
    : '';

  const tooltipContent = `${displayTitle}\n\n${timeDisplay}${event?.isRecurrenceInstance ? '\n\n()' : ''}${resourcesInfo}`;

  return tooltipContent;
}

export default generateTooltipContent;
