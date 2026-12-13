import { RoutineBlock, RescheduleProposal } from '../types';

/**
 * Converts "HH:MM" to minutes from midnight
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Converts minutes from midnight to "HH:MM"
 */
export function minutesToTime(mins: number): string {
  const normalized = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

/**
 * Finds adaptive rescheduling proposal for a missed block
 */
export function calculateAdaptiveReschedule(
  missedBlock: RoutineBlock,
  allBlocks: RoutineBlock[],
  currentMins: number = 14 * 60 // default 2:00 PM if not passed
): RescheduleProposal {
  const duration = timeToMinutes(missedBlock.endTime) - timeToMinutes(missedBlock.startTime);

  // Find flexible low-priority blocks after current time
  const remainingFlexibleBlocks = allBlocks
    .filter(b => b.id !== missedBlock.id && timeToMinutes(b.startTime) >= currentMins && b.isFlexible)
    .sort((a, b) => {
      // lower priority first
      const pOrder = { low: 0, medium: 1, high: 2 };
      return pOrder[a.priority] - pOrder[b.priority];
    });

  // Target evening slot between 18:00 and 22:00 if possible, or right after work
  let suggestedStartMins = 19 * 60 + 30; // 7:30 PM
  let affectedBlockName = 'entertainment';
  let shrinkMinutes = 30;

  if (remainingFlexibleBlocks.length > 0) {
    const targetBlock = remainingFlexibleBlocks[0];
    affectedBlockName = targetBlock.title.toLowerCase();
    suggestedStartMins = timeToMinutes(targetBlock.startTime);
    shrinkMinutes = Math.min(45, duration);
  }

  const suggestedEndMins = suggestedStartMins + duration;
  const suggestedStart = minutesToTime(suggestedStartMins);
  const suggestedEnd = minutesToTime(suggestedEndMins);

  const explanation = `You missed ${missedBlock.title} at ${missedBlock.startTime}. You have available capacity tonight. I'll move ${missedBlock.title} to ${suggestedStart} and shorten ${affectedBlockName} by ${shrinkMinutes} min.`;

  return {
    id: `prop-${Date.now()}`,
    missedBlockTitle: missedBlock.title,
    missedTime: missedBlock.startTime,
    explanation,
    originalBlockId: missedBlock.id,
    suggestedStartTime: suggestedStart,
    suggestedEndTime: suggestedEnd,
    status: 'pending',
  };
}
