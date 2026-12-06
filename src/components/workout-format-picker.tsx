import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { WheelPicker } from '@/components/ui/wheel-picker';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { WorkoutFormat } from '@/types/workout';
import { formatTime } from '@/utils/format';

const MINUTE_ITEMS = Array.from({ length: 61 }, (_, i) => String(i).padStart(2, '0'));
const SECOND_ITEMS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const DEFAULT_FORMAT_SECONDS = 600;

type WorkoutFormatPickerProps = {
  visible: boolean;
  format: WorkoutFormat;
  formatSeconds: number | null;
  onConfirm: (format: WorkoutFormat, formatSeconds: number | null) => void;
  onCancel: () => void;
};

export function WorkoutFormatPicker({
  visible,
  format,
  formatSeconds,
  onConfirm,
  onCancel,
}: WorkoutFormatPickerProps) {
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
            format={format}
            formatSeconds={formatSeconds}
            onConfirm={onConfirm}
          />
        )}
      </View>
    </Modal>
  );
}

type PickerSheetProps = {
  format: WorkoutFormat;
  formatSeconds: number | null;
  onConfirm: (format: WorkoutFormat, formatSeconds: number | null) => void;
};

function PickerSheet({ format, formatSeconds, onConfirm }: PickerSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const initialSeconds =
    typeof formatSeconds === 'number' && formatSeconds > 0
      ? formatSeconds
      : DEFAULT_FORMAT_SECONDS;
  const [mode, setMode] = useState<WorkoutFormat>(format === 'normal' ? 'normal' : 'for_time');
  const [minutes, setMinutes] = useState(
    Math.min(MINUTE_ITEMS.length - 1, Math.floor(initialSeconds / 60)),
  );
  const [seconds, setSeconds] = useState(initialSeconds % 60);

  const valueSeconds = Math.max(1, minutes * 60 + seconds);

  const handleConfirm = () => {
    onConfirm(mode, mode === 'normal' ? null : valueSeconds);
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
        <ThemedText type="heading">Formato</ThemedText>
        <Button label="Listo" size="md" onPress={handleConfirm} />
      </View>

      <View style={styles.options}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode('normal')}
          style={[
            styles.option,
            { borderColor: theme.border },
            mode === 'normal' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          ]}>
          <ThemedText type="smallBold">Normal</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Series y descanso
          </ThemedText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode('for_time')}
          style={[
            styles.option,
            { borderColor: theme.border },
            mode === 'for_time' && { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          ]}>
          <ThemedText type="smallBold">For time</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Tiempo límite
          </ThemedText>
        </Pressable>
      </View>

      {mode === 'normal' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
          Mantienes el funcionamiento actual de la tarjeta.
        </ThemedText>
      ) : (
        <>
          <ThemedText style={[styles.preview, { color: theme.accent }]}>
            {formatTime(valueSeconds)}
          </ThemedText>
          <View style={styles.wheels}>
            <WheelGroup label="min" items={MINUTE_ITEMS} value={minutes} onChange={setMinutes} />
            <WheelGroup label="seg" items={SECOND_ITEMS} value={seconds} onChange={setSeconds} />
          </View>
        </>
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
  hint: {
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
