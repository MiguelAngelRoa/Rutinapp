import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ExerciseTypePicker } from '@/components/exercise-type-picker';
import { RestTimePicker } from '@/components/rest-time-picker';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { WorkoutFormatPicker } from '@/components/workout-format-picker';
import { Radius, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import {
  createExtraExercise,
  type Exercise,
  type ExerciseMeasurement,
  type ExercisePrescription,
  type ExtraExercise,
  type WorkoutFormat,
} from '@/types/workout';
import { formatRest, formatTime } from '@/utils/format';

type ExerciseRowProps = {
  exercise: Exercise;
  onChange: (patch: Partial<Exercise>) => void;
  onDelete: () => void;
  isDragging?: boolean;
};

export function ExerciseRow({ exercise, onChange, onDelete, isDragging = false }: ExerciseRowProps) {
  const theme = useTheme();
  const { settings } = useSettings();
  const [pickerVisible, setPickerVisible] = useState(false);
  const [formatPickerVisible, setFormatPickerVisible] = useState(false);
  const [typePickerId, setTypePickerId] = useState<string | null>(null);
  const addExtraLockRef = useRef(false);
  const usesWeight = exercise.usesWeight === true;
  const extras = exercise.extraExercises ?? [];
  const isMulti = extras.length > 0;
  const showPanel = !isMulti || exercise.format !== 'for_time';
  const activePrescription: ExercisePrescription | null =
    typePickerId === exercise.id
      ? exercise
      : extras.find((extra) => extra.id === typePickerId) ?? null;

  const updateExtra = (id: string, patch: Partial<ExtraExercise>) => {
    onChange({
      extraExercises: extras.map((extra) =>
        extra.id === id ? createExtraExercise({ ...extra, ...patch }) : extra,
      ),
    });
  };

  const addExtra = () => {
    if (addExtraLockRef.current) return;
    addExtraLockRef.current = true;
    onChange({ extraExercises: [...extras, createExtraExercise()] });
    setTimeout(() => {
      addExtraLockRef.current = false;
    }, 300);
  };

  const removeChild = (id: string) => {
    if (typePickerId === id) setTypePickerId(null);
    if (id === exercise.id) {
      if (extras.length === 0) return;
      const [next, ...rest] = extras;
      onChange({
        name: next.name,
        reps: next.reps,
        measurement: next.measurement,
        durationSeconds: next.durationSeconds,
        usesWeight: next.usesWeight,
        weight: next.weight,
        extraExercises: rest,
      });
      return;
    }
    onChange({ extraExercises: extras.filter((extra) => extra.id !== id) });
  };

  const handleTypeConfirm = (
    measurement: ExerciseMeasurement,
    durationSeconds: number | null,
  ) => {
    if (typePickerId === exercise.id) {
      onChange({ measurement, durationSeconds });
    } else if (typePickerId != null) {
      updateExtra(typePickerId, { measurement, durationSeconds });
    }
    setTypePickerId(null);
  };

  const formatLabel =
    exercise.format === 'for_time'
      ? formatTime(exercise.formatSeconds ?? 600)
      : exercise.format === 'emom'
        ? 'EMOM'
        : exercise.format === 'wod'
          ? 'WOD'
          : 'Normal';

  return (
    <Card
      style={[
        styles.row,
        { borderColor: theme.borderSoft },
        isDragging && { borderColor: theme.accent, elevation: 8 },
      ]}>
      <View style={styles.header}>
        <MaterialCommunityIcons
          name={isDragging ? 'drag-horizontal' : 'drag'}
          size={22}
          color={isDragging ? theme.accent : theme.textSecondary}
        />
        <TextInput
          value={isMulti ? exercise.seriesName ?? '' : exercise.name}
          onChangeText={(value) =>
            onChange(isMulti ? { seriesName: value } : { name: value })
          }
          placeholder={isMulti ? 'Nombre de la serie' : 'Nombre del ejercicio'}
          placeholderTextColor={theme.textSecondary}
          style={[styles.nameInput, { color: theme.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Eliminar"
          onPress={onDelete}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color="#F04438" />
        </Pressable>
      </View>

      {showPanel ? (
        <View style={[styles.panel, { borderColor: theme.borderSoft }]}>
          <View style={styles.steppers}>
            {exercise.format !== 'for_time' ? (
              <Stepper
                label="Series"
                value={exercise.sets}
                step={1}
                onChange={(sets) => onChange({ sets })}
              />
            ) : null}
            {!isMulti ? (
              <MeasurementField
                item={exercise}
                onChangeReps={(reps) => onChange({ reps })}
                onOpenPicker={() => setTypePickerId(exercise.id)}
              />
            ) : null}
            {!isMulti && usesWeight ? (
              <View style={styles.stepper}>
                <ThemedText type="caps" themeColor="textSecondary" style={styles.stepperLabel}>
                  Peso ({settings.weightUnit})
                </ThemedText>
                <View style={[styles.weightInputWrap, { borderColor: theme.borderSoft }]}>
                  <TextInput
                    value={exercise.weight == null ? '' : String(exercise.weight)}
                    onChangeText={(text) => {
                      const clean = text.replace(',', '.').replace(/[^0-9.]/g, '');
                      if (clean === '') {
                        onChange({ weight: null });
                        return;
                      }
                      const num = Number(clean);
                      if (!Number.isNaN(num)) onChange({ weight: num });
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.textSecondary}
                    style={[styles.weightInput, { color: theme.text }]}
                  />
                </View>
              </View>
            ) : null}
          </View>

          {!isMulti ? (
            <View style={styles.weightRow}>
              <View style={styles.weightLabel}>
                <MaterialCommunityIcons
                  name="dumbbell"
                  size={16}
                  color={usesWeight ? theme.accent : theme.textSecondary}
                />
                <ThemedText
                  type="smallBold"
                  themeColor={usesWeight ? 'text' : 'textSecondary'}>
                  Con pesas
                </ThemedText>
              </View>
              <Switch
                value={usesWeight}
                onValueChange={(value) =>
                  onChange({ usesWeight: value, weight: value ? exercise.weight ?? null : null })
                }
                trackColor={{ true: theme.accent, false: theme.borderSoft }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {isMulti ? (
        <View style={styles.extras}>
          <ChildExerciseRow
            item={exercise}
            onChange={(patch) => onChange(patch)}
            onOpenPicker={() => setTypePickerId(exercise.id)}
            onRemove={() => removeChild(exercise.id)}
          />
          {extras.map((extra) => (
            <ChildExerciseRow
              key={extra.id}
              item={extra}
              onChange={(patch) => updateExtra(extra.id, patch)}
              onOpenPicker={() => setTypePickerId(extra.id)}
              onRemove={() => removeChild(extra.id)}
            />
          ))}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={addExtra}
        style={({ pressed }) => [
          styles.addExtraButton,
          { backgroundColor: theme.accentSoft },
          pressed && styles.pressed,
        ]}>
        <MaterialCommunityIcons name="plus" size={18} color={theme.accent} />
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          Agregar ejercicio
        </ThemedText>
      </Pressable>

      <View style={styles.chips}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Elegir formato de entrenamiento"
          onPress={() => setFormatPickerVisible(true)}
          style={({ pressed }) => [
            styles.chip,
            {
              borderColor:
                exercise.format === 'for_time' ? theme.accent : theme.borderSoft,
              backgroundColor:
                exercise.format === 'for_time' ? theme.accentSoft : 'transparent',
            },
            pressed && styles.pressed,
          ]}>
          <MaterialCommunityIcons
            name={exercise.format === 'for_time' ? 'timer-outline' : 'layers-outline'}
            size={16}
            color={exercise.format === 'for_time' ? theme.accent : theme.textSecondary}
          />
          <ThemedText
            type="smallBold"
            numberOfLines={1}
            themeColor={exercise.format === 'for_time' ? 'accent' : 'text'}>
            {formatLabel}
          </ThemedText>
          <MaterialCommunityIcons
            name="chevron-down"
            size={14}
            color={exercise.format === 'for_time' ? theme.accent : theme.textSecondary}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar descanso"
          onPress={() => setPickerVisible(true)}
          style={({ pressed }) => [
            styles.chip,
            { borderColor: theme.borderSoft },
            pressed && styles.pressed,
          ]}>
          <MaterialCommunityIcons name="timer-sand" size={16} color={theme.accent} />
          <ThemedText
            type="smallBold"
            numberOfLines={1}
            style={{ fontVariant: ['tabular-nums'] }}>
            {formatRest(exercise.restSeconds)}
          </ThemedText>
        </Pressable>
      </View>

      <RestTimePicker
        visible={pickerVisible}
        valueSeconds={exercise.restSeconds}
        onConfirm={(restSeconds) => {
          onChange({ restSeconds });
          setPickerVisible(false);
        }}
        onCancel={() => setPickerVisible(false)}
      />

      <ExerciseTypePicker
        visible={activePrescription != null}
        measurement={activePrescription?.measurement === 'time' ? 'time' : 'reps'}
        durationSeconds={activePrescription?.durationSeconds ?? null}
        onConfirm={handleTypeConfirm}
        onCancel={() => setTypePickerId(null)}
      />

      <WorkoutFormatPicker
        visible={formatPickerVisible}
        format={exercise.format ?? 'normal'}
        formatSeconds={exercise.formatSeconds ?? null}
        onConfirm={(format: WorkoutFormat, formatSeconds) => {
          onChange({ format, formatSeconds });
          setFormatPickerVisible(false);
        }}
        onCancel={() => setFormatPickerVisible(false)}
      />
    </Card>
  );
}

type ChildExerciseRowProps = {
  item: ExercisePrescription;
  onChange: (patch: Partial<ExercisePrescription>) => void;
  onOpenPicker: () => void;
  onRemove?: () => void;
};

function ChildExerciseRow({ item, onChange, onOpenPicker, onRemove }: ChildExerciseRowProps) {
  const theme = useTheme();
  const { settings } = useSettings();
  const usesWeight = item.usesWeight === true;

  return (
    <View style={[styles.extraRow, { borderColor: theme.borderSoft }]}>
      <View style={styles.extraHeader}>
        <TextInput
          value={item.name}
          onChangeText={(name) => onChange({ name })}
          placeholder="Nombre del ejercicio"
          placeholderTextColor={theme.textSecondary}
          style={[styles.extraNameInput, { color: theme.text }]}
        />
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quitar ejercicio"
            onPress={onRemove}
            style={({ pressed }) => [styles.extraRemoveButton, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="close" size={20} color="#F04438" />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.extraControls}>
        <MeasurementField
          item={item}
          onChangeReps={(reps) => onChange({ reps })}
          onOpenPicker={onOpenPicker}
          compact
        />

        <View style={styles.extraWeightToggle}>
          <ThemedText type="small">Con peso</ThemedText>
          <Switch
            value={usesWeight}
            onValueChange={(value) =>
              onChange({
                usesWeight: value,
                weight: value ? item.weight ?? null : null,
              })
            }
            trackColor={{ true: theme.accent, false: theme.borderSoft }}
          />
        </View>

        {usesWeight ? (
          <View style={styles.extraControl}>
            <ThemedText type="caps" themeColor="textSecondary" style={styles.stepperLabel}>
              Peso ({settings.weightUnit})
            </ThemedText>
            <TextInput
              value={item.weight == null ? '' : String(item.weight)}
              onChangeText={(text) => {
                const clean = text.replace(',', '.').replace(/[^0-9.]/g, '');
                if (clean === '') {
                  onChange({ weight: null });
                  return;
                }
                const num = Number(clean);
                if (!Number.isNaN(num)) onChange({ weight: num });
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.extraNumberInput,
                { borderColor: theme.borderSoft, color: theme.text },
              ]}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

type MeasurementFieldProps = {
  item: ExercisePrescription;
  onChangeReps: (reps: number) => void;
  onOpenPicker: () => void;
  compact?: boolean;
};

function MeasurementField({
  item,
  onChangeReps,
  onOpenPicker,
  compact = false,
}: MeasurementFieldProps) {
  const theme = useTheme();
  const isTime = item.measurement === 'time';

  return (
    <View style={[styles.stepper, compact && styles.compactStepper]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cambiar tipo de ejercicio"
        onPress={onOpenPicker}
        style={styles.measureLabel}>
        <ThemedText type="caps" themeColor="textSecondary" style={styles.stepperLabel}>
          {isTime ? 'Tiempo' : 'Reps'}
        </ThemedText>
        <MaterialCommunityIcons
          name="chevron-down"
          size={12}
          color={theme.textSecondary}
        />
      </Pressable>

      {isTime ? (
        <Pressable
          accessibilityRole="button"
          onPress={onOpenPicker}
          style={({ pressed }) => [
            styles.measureValue,
            { borderColor: theme.borderSoft },
            pressed && styles.pressed,
          ]}>
          <MaterialCommunityIcons name="clock-outline" size={16} color={theme.accent} />
          <ThemedText
            type="smallBold"
            style={{ color: theme.accent, fontVariant: ['tabular-nums'] }}>
            {formatTime(item.durationSeconds ?? 60)}
          </ThemedText>
        </Pressable>
      ) : (
        <View style={[styles.stepperControl, { borderColor: theme.borderSoft }]}>
          <StepButton
            label="−"
            onPress={() => onChangeReps(Math.max(0, item.reps - 1))}
            color={theme.accent}
          />
          <ThemedText type="smallBold" style={[styles.stepperValue, { color: theme.text }]}>
            {item.reps}
          </ThemedText>
          <StepButton label="+" onPress={() => onChangeReps(item.reps + 1)} color={theme.accent} />
        </View>
      )}
    </View>
  );
}

type StepperProps = {
  label: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
};

function Stepper({ label, value, step, onChange }: StepperProps) {
  const theme = useTheme();

  const handleChange = (delta: number) => {
    onChange(Math.max(0, value + delta * step));
  };

  return (
    <View style={styles.stepper}>
      <ThemedText type="caps" themeColor="textSecondary" style={styles.stepperLabel}>
        {label}
      </ThemedText>
      <View style={[styles.stepperControl, { borderColor: theme.borderSoft }]}>
        <StepButton label="−" onPress={() => handleChange(-1)} color={theme.accent} />
        <ThemedText type="smallBold" style={[styles.stepperValue, { color: theme.text }]}>
          {value}
        </ThemedText>
        <StepButton label="+" onPress={() => handleChange(1)} color={theme.accent} />
      </View>
    </View>
  );
}

function StepButton({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}>
      <ThemedText type="smallBold" style={{ color }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: Spacing.three,
    padding: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  nameInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: 700,
    paddingVertical: Spacing.one,
  },
  deleteButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  panel: {
    gap: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
  },
  steppers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  stepper: {
    flexGrow: 1,
    flexBasis: 116,
    alignItems: 'center',
    gap: Spacing.two,
  },
  compactStepper: {
    flexBasis: 96,
  },
  stepperLabel: {
    fontSize: 10,
  },
  stepperControl: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.one,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  measureLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  measureValue: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  weightLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  weightInputWrap: {
    minHeight: 48,
    minWidth: 104,
    borderRadius: Radius.lg,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  weightInput: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    paddingVertical: Spacing.two,
  },
  extras: {
    gap: Spacing.two,
  },
  extraRow: {
    gap: Spacing.two,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
  },
  extraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  extraNameInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: Spacing.one,
  },
  extraRemoveButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraControls: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  extraControl: {
    flexGrow: 1,
    flexBasis: 88,
    gap: Spacing.one,
  },
  extraNumberInput: {
    minHeight: 44,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.two,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  extraWeightToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  addExtraButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    minHeight: 44,
    borderRadius: Radius.lg,
  },
});
