import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'success' | 'ghost' | 'danger' | 'outline' | 'dark';

export type ButtonIcon = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type ButtonProps = PressableProps & {
  label: string;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  labelColor?: string;
  icon?: ButtonIcon;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  variant = 'primary',
  size = 'lg',
  labelColor,
  icon,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();

  const isFilled = variant === 'primary' || variant === 'success';
  const isOutline = variant === 'outline';
  const isDark = variant === 'dark';
  const backgroundColor =
    variant === 'primary'
      ? theme.accent
      : variant === 'success'
        ? theme.success
        : isOutline
          ? theme.background
          : isDark
            ? theme.background
            : 'transparent';
  const color =
    labelColor ??
    (isFilled
      ? theme.onAccent
      : variant === 'danger'
        ? '#F04438'
        : isOutline || isDark
          ? theme.accent
          : theme.textSecondary);

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        isFilled ? styles.filled : styles.ghost,
        isOutline && styles.outline,
        size === 'lg' ? styles.lg : styles.md,
        { backgroundColor, borderColor: isOutline ? theme.accent : undefined },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}>
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={size === 'lg' ? 20 : 18}
          color={color}
        />
      ) : null}
      <ThemedText style={[styles.label, { color }, size === 'lg' ? styles.labelLg : styles.labelMd]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  filled: {
    borderRadius: Radius.md,
  },
  ghost: {
    borderRadius: Radius.md,
  },
  outline: {
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  lg: {
    height: 56,
    paddingHorizontal: Spacing.five,
  },
  md: {
    height: 44,
    paddingHorizontal: Spacing.four,
  },
  label: {
    fontWeight: 700,
  },
  labelLg: {
    fontSize: 16,
    lineHeight: 22,
  },
  labelMd: {
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.45,
  },
});
