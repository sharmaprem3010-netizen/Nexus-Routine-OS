export interface HealthScoreBreakdown {
  score: number;
  sleep: { score: number; max: number; label: string };
  tasks: { score: number; max: number; label: string };
  study: { score: number; max: number; label: string };
  exercise: { score: number; max: number; label: string };
  habits: { score: number; max: number; label: string };
  consistency: { score: number; max: number; label: string };
  advice: string;
}

export function calculateRoutineHealthScore(params: {
  sleepHours: number;
  tasksCompletedToday: number;
  tasksTotalToday: number;
  studyMinutesToday: number;
  exerciseMinutesToday: number;
  waterOzToday: number;
  habitsCompletedToday: number;
  habitsTotalToday: number;
  routineAdherenceRate?: number; // 0 to 1
}): HealthScoreBreakdown {
  const {
    sleepHours = 7.5,
    tasksCompletedToday = 3,
    tasksTotalToday = 4,
    studyMinutesToday = 210, // ~3.5 hours
    exerciseMinutesToday = 45,
    waterOzToday = 80,
    habitsCompletedToday = 5,
    habitsTotalToday = 6,
    routineAdherenceRate = 0.85,
  } = params;

  // 1. Sleep score (max 20 pts)
  let sleepScore = 0;
  if (sleepHours >= 7.0 && sleepHours <= 8.5) {
    sleepScore = 20;
  } else if (sleepHours >= 6.0 && sleepHours < 7.0) {
    sleepScore = 15;
  } else if (sleepHours > 8.5 && sleepHours <= 9.5) {
    sleepScore = 17;
  } else if (sleepHours >= 5.0) {
    sleepScore = 10;
  } else if (sleepHours > 0) {
    sleepScore = 5;
  } else {
    sleepScore = 0;
  }

  // 2. Tasks completed score (max 20 pts)
  let taskScore = 0;
  if (tasksTotalToday > 0) {
    const ratio = Math.min(1, tasksCompletedToday / tasksTotalToday);
    taskScore = Math.round(ratio * 20);
  }

  // 3. Study momentum score (max 20 pts) - Target: 240 mins (4 hours)
  let studyScore = 0;
  if (studyMinutesToday >= 240) {
    studyScore = 20;
  } else if (studyMinutesToday >= 180) {
    studyScore = 17;
  } else if (studyMinutesToday >= 120) {
    studyScore = 14;
  } else if (studyMinutesToday >= 60) {
    studyScore = 10;
  } else if (studyMinutesToday > 0) {
    studyScore = Math.round((studyMinutesToday / 60) * 8);
  }

  // 4. Exercise & Hydration (max 15 pts) - 10 for exercise (30+ min), 5 for water (64+ oz)
  const exercisePart = exerciseMinutesToday >= 40 ? 10 : exerciseMinutesToday >= 25 ? 8 : exerciseMinutesToday > 0 ? 5 : 0;
  const waterPart = waterOzToday >= 64 ? 5 : waterOzToday >= 40 ? 3 : waterOzToday > 0 ? 1 : 0;
  const exerciseScore = exercisePart + waterPart;

  // 5. Habits score (max 15 pts)
  let habitScore = 0;
  if (habitsTotalToday > 0) {
    const hRatio = Math.min(1, habitsCompletedToday / habitsTotalToday);
    habitScore = Math.round(hRatio * 15);
  }

  // 6. Schedule consistency (max 10 pts)
  const consistencyScore = Math.round(Math.min(1, Math.max(0, routineAdherenceRate)) * 10);

  const totalScore = Math.min(100, Math.max(0, sleepScore + taskScore + studyScore + exerciseScore + habitScore + consistencyScore));

  let advice = "Solid momentum! Maintain your evening wind-down routine to protect sleep.";
  if (totalScore >= 90) {
    advice = "Exceptional performance! High energy and peak discipline across all routines.";
  } else if (totalScore < 60) {
    advice = "Pacing warning: Prioritize 7+ hours of sleep and complete your next top study session.";
  } else if (studyScore < 14) {
    advice = "Study target lagging: Lock in a focused 50-minute Pomodoro block now.";
  } else if (sleepScore < 15) {
    advice = "Sleep recovery is below optimal (under 7h). Consider moving bedtime up tonight.";
  }

  return {
    score: totalScore,
    sleep: { score: sleepScore, max: 20, label: `${sleepHours.toFixed(1)}h logged` },
    tasks: { score: taskScore, max: 20, label: `${tasksCompletedToday}/${tasksTotalToday || 0} completed` },
    study: { score: studyScore, max: 20, label: `${Math.round(studyMinutesToday / 60 * 10) / 10}h / 4h target` },
    exercise: { score: exerciseScore, max: 15, label: `${exerciseMinutesToday}m gym · ${waterOzToday}oz` },
    habits: { score: habitScore, max: 15, label: `${habitsCompletedToday}/${habitsTotalToday || 0} checked` },
    consistency: { score: consistencyScore, max: 10, label: `${Math.round(routineAdherenceRate * 100)}% adherence` },
    advice,
  };
}
