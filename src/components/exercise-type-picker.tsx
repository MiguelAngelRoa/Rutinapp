import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { WheelPicker } from '@/components/ui/wheel-picker';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { ExerciseMeasurement } from '@/types/workout';
import { formatTime } from '@/utils/format';

const MINUTE_ITEMS = Array.from({ length: 61 }, (_, i) => String(i).padStart(2, '0'));
const SECOND_ITEMS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const DEFAULT_DURATION = 60;

type ExerciseTypePickerProps = {
  visible: boolean;
  measurement: ExerciseMeasurement;
  durationSeconds: number | null;
  onConfirm: (measurement: ExerciseMeasurement, durationSeconds: number | null) => void;
  onCancel: () => void;
};

export function ExerciseTypePicker({
  visible,
  measurement,
  durationSeconds,
  onConfirm,
  onCancel,
}: ExerciseTypePickerProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" style={styles.backdrop} onPress={onCancel} />

        {visible && (
          <PickerSheet
            measurement={measurement}
            durationSeconds={durationSeconds}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        )}
      </View>
    </Modal>
  );
}

type PickerSheetProps = {
  measurement: ExerciseMeasurement;
  durationSeconds: number | null;
  onConfirm: (measurement: ExerciseMeasurement, durationSeconds: number | null) => void;
  onCancel: () => void;
};

function PickerSheet({ measurement, durationSeconds, onConfirm }: PickerSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const initialDuration =
    typeof durationSeconds === 'number' && durationSeconds > 0 ? durationSeconds : DEFAULT_DURATION;
  const [mode, setMode] = useState<ExerciseMeasurement>(measurement);
  const [minutes, setMinutes] = useState(
    Math.min(MINUTE_ITEMS.length - 1, Math.floor(initialDuration / 60)),
  );
  const [seconds, setSeconds] = useState(initialDuration % 60);

  const valueSeconds = Math.max(1, minutes * 60 + seconds);

  const handleConfirm = () => {
    onConfirm(mode, mode === 'time' ? valueSeconds : null);
  };

  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: theme.border,
          paddingBottom: insets.bottom + Spacing.four,
        },
      ]}>
      <View style={[styles.handle, { backgroundColor: theme.border }]} />

      <View style={styles.header}>
        <ThemedText type="heading">Tipo de ejercicio</ThemedText>
        <Button label="Listo" size="md" onPress={handleConfirm} />
      </View>

      <View style={styles.options}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode('reps')}
          style={[
            styles.option,
            { borderColor: theme.border },
            mode === 'reps' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          ]}>
          <ThemedText type="smallBold">Repeticiones</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Por reps
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode('time')}
          style={[
            styles.option,
            { borderColor: theme.border },
            mode === 'time' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          ]}>
          <ThemedText type="smallBold">Tiempo</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Por duración
          </ThemedText>
        </Pressable>
      </View>

      {mode === 'time' ? (
        <>
          <ThemedText style={[styles.preview, { color: theme.accent }]}>
            {formatTime(valueSeconds)}
          </ThemedText>

          <View style={styles.wheels}>
            <WheelGroup label="min" items={MINUTE_ITEMS} value={minutes} onChange={setMinutes} />
            <WheelGroup label="seg" items={SECOND_ITEMS} value={seconds} onChange={setSeconds} />
          </View>
        </>
      ) : (
        <ThemedText type="small" themeColor="textSecondary" style={styles.repsHint}>
          Ajusta las repeticiones en la tarjeta.
        </ThemedText>
      )}
    </View>
  );
}

type WheelGroupProps = {
  label: string;
  items: readonly string[];
  value: number;
  onChange: (value: number) => void;
};

function WheelGroup({ label, items, value, onChange }: WheelGroupProps) {
  return (
    <View style={styles.wheelGroup}>
      <WheelPicker items={items} initialIndex={value} onChange={onChange} />
      <ThemedText type="caps" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(6, 17, 38, 0.5)',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginBottom: Spacing.three,
  },
  options: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
  option: {
    flex: 1,
    gap: 2,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  preview: {
    fontFamily: Fonts.mono,
    fontSize: 48,
    lineHeight: 56,
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
    marginTop: Spacing.three,
  },
  repsHint: {
    marginTop: Spacing.three,
  },
  wheels: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.five,
    marginTop: Spacing.two,
  },
  wheelGroup: {
    alignItems: 'center',
    gap: Spacing.two,
    width: 96,
  },
});
