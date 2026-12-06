import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Radius, Spacing, TopInset } from '@/constants/theme';
import { useSettings, type WeightUnit } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';

type SettingsScreenProps = {
  contentTopInset?: number;
};

const UNITS: { value: WeightUnit; label: string }[] = [
  { value: 'kg', label: 'Kilogramos (kg)' },
  { value: 'lb', label: 'Libras (lb)' },
];

export function SettingsScreen({ contentTopInset }: SettingsScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, setWeightUnit, setBackgroundPip } = useSettings();

  return (
    <ThemedView
      style={[
        styles.screen,
        {
          paddingTop: contentTopInset ?? insets.top + TopInset,
          paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
        },
      ]}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <ThemedText type="caps" themeColor="textSecondary">
            Ajustes
          </ThemedText>
          <ThemedText type="heading">Configuración</ThemedText>
        </View>

        <View style={[styles.section, { borderColor: theme.border }]}>
          <ThemedText type="smallBold">Unidad de peso</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Se usa al registrar peso en ejercicios con pesas.
          </ThemedText>
          <View style={styles.options}>
            {UNITS.map((unit) => {
              const active = settings.weightUnit === unit.value;
              return (
                <Pressable
                  key={unit.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setWeightUnit(unit.value)}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      borderColor: active ? theme.accent : theme.border,
                      backgroundColor: active ? theme.accentSoft : theme.backgroundSelected,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <ThemedText type="smallBold" style={{ color: active ? theme.accent : theme.text }}>
                    {unit.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.section, { borderColor: theme.border }]}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <ThemedText type="smallBold">Minimizar timer en segundo plano</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Muestra la ventana flotante del descanso al salir de la app (Android).
              </ThemedText>
            </View>
            <Switch
              value={settings.backgroundPip}
              onValueChange={setBackgroundPip}
              trackColor={{ true: theme.accent, false: theme.backgroundSelected }}
            />
          </View>
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: Spacing.five,
  },
  container: {
    flex: 1,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
    gap: Spacing.four,
    paddingTop: Spacing.four,
  },
  header: {
    gap: Spacing.one,
  },
  section: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  options: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  option: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  rowText: {
    flex: 1,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});