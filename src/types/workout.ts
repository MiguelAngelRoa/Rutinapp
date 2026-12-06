export type ExerciseMeasurement = 'reps' | 'time';

export type WorkoutFormat = 'normal' | 'for_time' | 'emom' | 'wod';

export type ExercisePrescription = {
  id: string;
  name: string;
  reps: number;
  usesWeight?: boolean;
  weight?: number | null;
  measurement?: ExerciseMeasurement;
  durationSeconds?: number | null;
};

export type ExtraExercise = ExercisePrescription;

export type Exercise = ExercisePrescription & {
  sets: number;
  restSeconds: number;
  seriesName?: string;
  format?: WorkoutFormat;
  formatSeconds?: number | null;
  extraExercises?: ExtraExercise[];
};

export type Routine = {
  name: string;
  exercises: Exercise[];
};

export type SavedRoutine = {
  id: string;
  name: string;
  exercises: Exercise[];
  updatedAt: number;
};

export type TimeOfDay = {
  hour: number;
  minute: number;
};

export type DayEventKind = 'routine' | 'activity' | 'run';

export type DayEvent = {
  id: string;
  startTime: TimeOfDay;
  /** Exclusive end of the event (the last occupied hour row is `endTime.hour - 1`). */
  endTime: TimeOfDay;
  /** What the event represents. `run` events schedule a running session with an optional distance goal. */
  kind: DayEventKind;
  routineId: string | null;
  /** Custom activity label that doesn't reference a saved routine, e.g. "Jiu Jitsu". */
  activity: string;
  /** Distance goal in kilometers for `run` events. */
  kmGoal: number | null;
};

/** Non-time fields of an event, used to create or update a scheduled slot. */
export type DayEventContent = Omit<DayEvent, 'id' | 'startTime' | 'endTime'>;

export type DayPlan = {
  /** Scheduled events for the day (one per hour). */
  events: DayEvent[];
  isRest: boolean;
  notes: string;
};

export type WeekSchedule = DayPlan[];

/** Format identifier used when routines are shared/imported as files or links. */
export const ROUTINE_SHARE_FORMAT = 'rutinapp-routine' as const;

/** Versioned payload exchanged when sharing a routine. */
export type RoutineSharePayload = {
  format: typeof ROUTINE_SHARE_FORMAT;
  version: 1;
  routine: Routine;
};

function isValidMeasurement(value: unknown): value is ExerciseMeasurement | undefined {
  return value == null || value === 'reps' || value === 'time';
}

function isValidWeight(value: unknown): boolean {
  return value == null || (typeof value === 'number' && value >= 0);
}

function isValidDuration(value: unknown): boolean {
  return value == null || (typeof value === 'number' && value >= 0);
}

function isValidFormat(value: unknown): value is WorkoutFormat | undefined {
  return (
    value == null || value === 'normal' || value === 'for_time' || value === 'emom' || value === 'wod'
  );
}

function isExtraExercise(value: unknown): value is ExtraExercise {
  if (typeof value !== 'object' || value == null) return false;
  const extra = value as Partial<ExtraExercise>;
  return (
    typeof extra.id === 'string' &&
    typeof extra.name === 'string' &&
    typeof extra.reps === 'number' &&
    (extra.usesWeight == null || typeof extra.usesWeight === 'boolean') &&
    isValidWeight(extra.weight) &&
    isValidMeasurement(extra.measurement) &&
    isValidDuration(extra.durationSeconds)
  );
}

export function isExercise(value: unknown): value is Exercise {
  if (typeof value !== 'object' || value == null) return false;
  const exercise = value as Partial<Exercise>;
  const validExtras =
    exercise.extraExercises == null ||
    (Array.isArray(exercise.extraExercises) && exercise.extraExercises.every(isExtraExercise));
  return (
    typeof exercise.id === 'string' &&
    typeof exercise.name === 'string' &&
    typeof exercise.sets === 'number' &&
    typeof exercise.reps === 'number' &&
    typeof exercise.restSeconds === 'number' &&
    (exercise.usesWeight == null || typeof exercise.usesWeight === 'boolean') &&
    isValidWeight(exercise.weight) &&
    isValidMeasurement(exercise.measurement) &&
    isValidDuration(exercise.durationSeconds) &&
    isValidFormat(exercise.format) &&
    isValidDuration(exercise.formatSeconds) &&
    (exercise.seriesName == null || typeof exercise.seriesName === 'string') &&
    validExtras
  );
}

export function isRoutine(value: unknown): value is Routine {
  if (typeof value !== 'object' || value == null) return false;
  const routine = value as Partial<Routine>;
  return (
    typeof routine.name === 'string' &&
    Array.isArray(routine.exercises) &&
    routine.exercises.every(isExercise)
  );
}

export const WEEKDAY_NAMES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

export function createEmptyDayPlan(): DayPlan {
  return {
    events: [],
    isRest: false,
    notes: '',
  };
}

/** One hour after the given time (wraps to 0 after 23). */
export function nextHour(time: TimeOfDay): TimeOfDay {
  return { hour: (time.hour + 1) % 24, minute: time.minute };
}

export function createDayEvent(
  startTime: TimeOfDay,
  partial: Partial<Omit<DayEvent, 'id' | 'startTime'>> = {},
): DayEvent {
  const kmGoal =
    typeof partial.kmGoal === 'number' && partial.kmGoal > 0 ? partial.kmGoal : null;
  return {
    id: createId(),
    startTime: { ...startTime },
    endTime: partial.endTime ? { ...partial.endTime } : nextHour(startTime),
    kind:
      partial.kind === 'run'
        ? 'run'
        : partial.routineId != null
          ? 'routine'
          : 'activity',
    routineId: partial.routineId ?? null,
    activity: partial.activity ?? '',
    kmGoal,
  };
}

export function createEmptyWeek(): WeekSchedule {
  return Array.from({ length: 7 }, () => createEmptyDayPlan());
}

/** JavaScript getDay() (0 = Sunday) mapped to a Monday-first index (0 = Lunes). */
export function mondayFirstIndex(jsDay: number): number {
  return (jsDay + 6) % 7;
}

function normalizePrescription(partial: Partial<ExercisePrescription>): ExercisePrescription {
  const usesWeight = partial.usesWeight === true;
  const weight =
    usesWeight && typeof partial.weight === 'number' && partial.weight >= 0 ? partial.weight : null;
  const measurement: ExerciseMeasurement = partial.measurement === 'time' ? 'time' : 'reps';
  const durationSeconds =
    measurement === 'time' &&
    typeof partial.durationSeconds === 'number' &&
    partial.durationSeconds > 0
      ? partial.durationSeconds
      : null;
  return {
    id: partial.id ?? createId(),
    name: partial.name ?? '',
    reps: typeof partial.reps === 'number' && partial.reps >= 0 ? partial.reps : 10,
    usesWeight,
    weight,
    measurement,
    durationSeconds,
  };
}

export function createExtraExercise(partial: Partial<ExtraExercise> = {}): ExtraExercise {
  return normalizePrescription(partial);
}

export function createExercise(partial: Partial<Exercise> = {}): Exercise {
  const extraExercises = Array.isArray(partial.extraExercises)
    ? partial.extraExercises.map((extra) => createExtraExercise(extra))
    : [];
  const format: WorkoutFormat =
    partial.format === 'for_time' ||
    partial.format === 'emom' ||
    partial.format === 'wod'
      ? partial.format
      : 'normal';
  const formatSeconds =
    format !== 'normal' &&
    typeof partial.formatSeconds === 'number' &&
    partial.formatSeconds > 0
      ? partial.formatSeconds
      : null;
  return {
    ...normalizePrescription(partial),
    sets: partial.sets ?? 3,
    restSeconds: partial.restSeconds ?? 60,
    seriesName: partial.seriesName ?? '',
    format,
    formatSeconds,
    extraExercises,
  };
}

export function createRoutine(name: string, exercises: Exercise[]): SavedRoutine {
  return {
    id: createId(),
    name,
    exercises: exercises.map((exercise) => ({ ...exercise })),
    updatedAt: Date.now(),
  };
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `exercise-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const DEFAULT_ROUTINE: Routine = {
  name: 'Mi rutina',
  exercises: [],
};
