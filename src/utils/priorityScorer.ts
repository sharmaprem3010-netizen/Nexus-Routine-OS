import { Priority, Task } from '../types';

export interface DeadlineRisk {
  isRisky: boolean;
  hoursUntilDeadline: number;
  estimatedHours: number;
  availableFocusHours: number;
  riskLevel: 'safe' | 'warning' | 'critical';
  riskMessage: string;
}

/**
 * Computes automated priority score (0-100) based on urgency, importance, and duration
 */
export function computeTaskPriorityScore(task: {
  priority: Priority;
  deadline?: string;
  estimatedMinutes: number;
}): number {
  let score = 50;

  // Base priority weighting
  if (task.priority === 'high') score += 25;
  if (task.priority === 'medium') score += 10;
  if (task.priority === 'low') score -= 10;

  // Urgency weighting based on deadline
  if (task.deadline) {
    const deadlineMs = new Date(task.deadline).getTime();
    const nowMs = Date.now();
    const diffHours = (deadlineMs - nowMs) / (1000 * 3600);

    if (diffHours <= 0) {
      score += 25; // overdue!
    } else if (diffHours < 24) {
      score += 20; // due today
    } else if (diffHours < 48) {
      score += 15; // due tomorrow
    } else if (diffHours < 72) {
      score += 10;
    } else if (diffHours < 168) {
      score += 5; // due this week
    }
  }

  // Workload weighting
  if (task.estimatedMinutes >= 120) score += 5;

  return Math.min(100, Math.max(0, score));
}

/**
 * Evaluates deadline risk: needed hours vs realistic available hours
 */
export function evaluateDeadlineRisk(task: Task, dailyAvailableHours = 5): DeadlineRisk {
  if (!task.deadline || task.status === 'done') {
    return {
      isRisky: false,
      hoursUntilDeadline: 999,
      estimatedHours: task.estimatedMinutes / 60,
      availableFocusHours: 999,
      riskLevel: 'safe',
      riskMessage: 'No immediate deadline risk',
    };
  }

  const deadlineMs = new Date(task.deadline).getTime();
  const diffHours = Math.max(0, (deadlineMs - Date.now()) / (1000 * 3600));
  const estimatedHours = task.estimatedMinutes / 60;
  
  // Available realistic focus hours (e.g. 5 hours of deep work per 24 hour block)
  const daysUntil = diffHours / 24;
  const availableFocusHours = Math.max(0.5, daysUntil * dailyAvailableHours);

  if (diffHours < estimatedHours) {
    return {
      isRisky: true,
      hoursUntilDeadline: Math.round(diffHours * 10) / 10,
      estimatedHours: Math.round(estimatedHours * 10) / 10,
      availableFocusHours: Math.round(availableFocusHours * 10) / 10,
      riskLevel: 'critical',
      riskMessage: `Critical: Needs ${estimatedHours.toFixed(1)}h but only ${diffHours.toFixed(1)}h remain before deadline!`,
    };
  } else if (availableFocusHours < estimatedHours * 1.25) {
    return {
      isRisky: true,
      hoursUntilDeadline: Math.round(diffHours * 10) / 10,
      estimatedHours: Math.round(estimatedHours * 10) / 10,
      availableFocusHours: Math.round(availableFocusHours * 10) / 10,
      riskLevel: 'warning',
      riskMessage: `Warning: Tight schedule buffer (${availableFocusHours.toFixed(1)}h available for ${estimatedHours.toFixed(1)}h estimate).`,
    };
  }

  return {
    isRisky: false,
    hoursUntilDeadline: Math.round(diffHours * 10) / 10,
    estimatedHours: Math.round(estimatedHours * 10) / 10,
    availableFocusHours: Math.round(availableFocusHours * 10) / 10,
    riskLevel: 'safe',
    riskMessage: 'On track with adequate focus capacity.',
  };
}

/**
 * Natural language quick-add parser
 * e.g. "Finish SQL assignment tomorrow 6pm, 2h, high"
 */
export function parseNaturalLanguageTask(input: string): {
  title: string;
  priority: Priority;
  estimatedMinutes: number;
  category: string;
  deadline?: string;
} {
  let title = input.trim();
  let priority: Priority = 'medium';
  let estimatedMinutes = 60;
  let category = 'Study';
  let deadline: string | undefined = undefined;

  // Check priority flags
  if (/(\bhigh\b|🔴|urgent|p1)/i.test(title)) {
    priority = 'high';
    title = title.replace(/(\bhigh\b|🔴|urgent|p1)/i, '').trim();
  } else if (/(\blow\b|🟢|minor|p3)/i.test(title)) {
    priority = 'low';
    title = title.replace(/(\blow\b|🟢|minor|p3)/i, '').trim();
  } else if (/(\bmedium\b|🟡|p2)/i.test(title)) {
    priority = 'medium';
    title = title.replace(/(\bmedium\b|🟡|p2)/i, '').trim();
  }

  // Check duration (e.g., 2h, 90m, 45 mins, 1.5 hours)
  const durationMatch = title.match(/(\d+(?:\.\d+)?)\s*(h|hr|hours|m|min|mins)\b/i);
  if (durationMatch) {
    const val = parseFloat(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    if (unit.startsWith('h')) {
      estimatedMinutes = Math.round(val * 60);
    } else {
      estimatedMinutes = Math.round(val);
    }
    title = title.replace(durationMatch[0], '').trim();
  }

  // Check category keywords
  if (/(\bworkout\b|\bgym\b|\bhealth\b|\brun\b)/i.test(title)) {
    category = 'Health';
  } else if (/(\bwork\b|\bclient\b|\bmeeting\b|\bdeploy\b)/i.test(title)) {
    category = 'Work';
  } else if (/(\bpersonal\b|\bgrocery\b|\bcall\b)/i.test(title)) {
    category = 'Personal';
  } else {
    category = 'Study';
  }

  // Check deadline (tomorrow, today, 6pm, etc.)
  const now = new Date();
  if (/\btomorrow\b/i.test(title)) {
    const tmr = new Date(now);
    tmr.setDate(now.getDate() + 1);
    tmr.setHours(18, 0, 0, 0);
    deadline = tmr.toISOString();
    title = title.replace(/\btomorrow\b/i, '').trim();
  } else if (/\btoday\b/i.test(title)) {
    const td = new Date(now);
    td.setHours(21, 0, 0, 0);
    deadline = td.toISOString();
    title = title.replace(/\btoday\b/i, '').trim();
  }

  // Clean trailing commas or extra punctuation
  title = title.replace(/^[,\s-]+|[,\s-]+$/g, '').trim();
  if (!title) title = 'Untitled Task';

  return {
    title,
    priority,
    estimatedMinutes,
    category,
    deadline,
  };
}
