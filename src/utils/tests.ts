import { calculateRoutineHealthScore } from './healthScore';
import { calculateAdaptiveReschedule, timeToMinutes, minutesToTime } from './adaptiveRescheduler';
import { computeTaskPriorityScore, evaluateDeadlineRisk, parseNaturalLanguageTask } from './priorityScorer';
import { RoutineBlock } from '../types';

// Simple lightweight assertion runner
function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function runAllUnitTests() {
  console.log('[Tests] Starting unit tests for Personal Routine OS...');

  // Test 1: Routine Health Score
  const perfectHealth = calculateRoutineHealthScore({
    sleepHours: 8.0,
    tasksCompletedToday: 5,
    tasksTotalToday: 5,
    studyMinutesToday: 240,
    exerciseMinutesToday: 45,
    waterOzToday: 90,
    habitsCompletedToday: 6,
    habitsTotalToday: 6,
    routineAdherenceRate: 1.0,
  });
  assert(perfectHealth.score >= 95, `Expected high score >= 95, got ${perfectHealth.score}`);
  assert(perfectHealth.sleep.score === 20, 'Sleep score should be max 20 for 8.0 hours');
  assert(perfectHealth.tasks.score === 20, 'Task score should be max 20 for 5/5 tasks');

  // Test 2: Low sleep penalty
  const lowSleepHealth = calculateRoutineHealthScore({
    sleepHours: 4.5,
    tasksCompletedToday: 2,
    tasksTotalToday: 5,
    studyMinutesToday: 60,
    exerciseMinutesToday: 0,
    waterOzToday: 20,
    habitsCompletedToday: 2,
    habitsTotalToday: 6,
  });
  assert(lowSleepHealth.score < 60, `Expected low health score < 60, got ${lowSleepHealth.score}`);

  // Test 3: Time conversions
  assert(timeToMinutes('07:30') === 450, '07:30 should be 450 minutes');
  assert(minutesToTime(450) === '07:30', '450 minutes should be 07:30');

  // Test 4: Adaptive Rescheduling Explanation
  const missedBlock: RoutineBlock = {
    id: 'test-1',
    profileId: 'bootcamp',
    title: 'Python Lab',
    type: 'study',
    startTime: '14:00',
    endTime: '16:00',
    daysOfWeek: [1, 2, 3, 4, 5],
    priority: 'high',
    isFlexible: false,
  };

  const schedule: RoutineBlock[] = [
    missedBlock,
    {
      id: 'test-2',
      profileId: 'bootcamp',
      title: 'Evening Entertainment',
      type: 'entertainment',
      startTime: '19:30',
      endTime: '21:30',
      daysOfWeek: [1, 2, 3, 4, 5],
      priority: 'low',
      isFlexible: true,
    },
  ];

  const proposal = calculateAdaptiveReschedule(missedBlock, schedule, 14 * 60);
  assert(proposal.status === 'pending', 'Proposal should be pending');
  assert(proposal.explanation.includes('Python Lab'), 'Explanation should mention missed Python Lab');
  assert(proposal.explanation.includes('shorten'), 'Explanation should explain shortening entertainment');

  // Test 5: Natural Language Quick-Add Parser
  const parsed = parseNaturalLanguageTask('Finish SQL assignment tomorrow 6pm, 2h, high');
  assert(parsed.title.includes('Finish SQL assignment'), 'Title should extract clean task name');
  assert(parsed.priority === 'high', 'Priority should parse to high');
  assert(parsed.estimatedMinutes === 120, '2h should parse to 120 minutes');
  assert(parsed.deadline !== undefined, 'Deadline should be computed for tomorrow');

  // Test 6: Deadline Risk Detection
  const riskyTask = {
    id: 't-risk',
    title: 'Urgent Capstone',
    priority: 'high' as const,
    status: 'todo' as const,
    deadline: new Date(Date.now() + 2 * 3600 * 1000).toISOString(), // 2 hours away
    estimatedMinutes: 240, // 4 hours needed!
    category: 'Study',
    subtasks: [],
    createdAt: new Date().toISOString(),
  };
  const risk = evaluateDeadlineRisk(riskyTask);
  assert(risk.isRisky === true, 'Task needing 4h in 2h deadline must be risky');
  assert(risk.riskLevel === 'critical', 'Risk level should be critical');

  console.log('[Tests] All 6 unit tests passed successfully!');
  return true;
}
