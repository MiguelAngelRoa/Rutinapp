import { useEffect, useRef, useState } from "react";
import {
  Modal,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  Vibration,
  View,
} from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAudioPlayer, type AudioPlayer } from "expo-audio";
import ExpoPip from "expo-pip";

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";

import { RestTimer } from "@/components/rest-timer";
import { RoutineSaveDialog } from "@/components/routine-save-dialog";
import { RoutineSidebar } from "@/components/routine-sidebar";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Button, type ButtonIcon } from "@/components/ui/button";
import {
  MaxContentWidth,
  Radius,
  Spacing,
  TopInset,
} from "@/constants/theme";
import { useSettings } from "@/context/settings-context";
import { useWorkout } from "@/context/workout-context";
import { useFormatTimer } from "@/hooks/use-format-timer";
import { useRestTimer, openNotificationSettings, openExactAlarmSettings } from "@/hooks/use-rest-timer";
import { useTheme } from "@/hooks/use-theme";
import type { ExercisePrescription, Routine } from "@/types/workout";
import { formatTime } from "@/utils/format";

type TrainScreenProps = {
  /** Overrides the top inset (safe area + web TopInset) when embedded below a header. */
  contentTopInset?: number;
};

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

const PIP_WIDTH = 1;
const PIP_HEIGHT = 1;
const EXACT_ALARM_HINT_KEY = "rutinapp:exact-alarm-hint-dismissed:v1";

export function TrainScreen({ contentTopInset }: TrainScreenProps) {
  const { routine } = useWorkout();
  const { settings } = useSettings();
  const weightUnit = settings.weightUnit;
  const [sessionRoutine, setSessionRoutine] = useState<Routine>(routine);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [completedSets, setCompletedSets] = useState(0);
  const [done, setDone] = useState(false);
  const [restartModalVisible, setRestartModalVisible] = useState(false);
  const [undoModalVisible, setUndoModalVisible] = useState(false);
  const [forwardModalVisible, setForwardModalVisible] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [saveVisible, setSaveVisible] = useState(false);
  const [exactAlarmHintDismissed, setExactAlarmHintDismissed] = useState(true);
  const restTimer = useRestTimer();
  const formatTimer = useFormatTimer();
  const stopFormatTimer = formatTimer.stop;

  useEffect(() => {
    if (Platform.OS !== "android") return;
    AsyncStorage.getItem(EXACT_ALARM_HINT_KEY)
      .then((value) => {
        if (value !== "1") {
          AsyncStorage.setItem(EXACT_ALARM_HINT_KEY, "1").catch(() => {});
        }
      })
      .catch(() => {});
  }, []);
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();

  const setDoneSound = useAudioPlayer(require("@/assets/sounds/set-done.wav"));
  const restFinishSound = useAudioPlayer(
    require("@/assets/sounds/silbato.mp3"),
  );

  const playBeep = (player: AudioPlayer) => {
    player.seekTo(0);
    player.play();
  };

  const exercise = sessionRoutine.exercises[exerciseIndex];
  const isMulti = (exercise?.extraExercises?.length ?? 0) > 0;
  const prescriptions: ExercisePrescription[] = exercise
    ? [exercise, ...(exercise.extraExercises ?? [])]
    : [];
  const isLastExercise = exerciseIndex >= sessionRoutine.exercises.length - 1;
  const isForTime = exercise?.format === "for_time";
  const activeSets = isForTime ? 1 : (exercise?.sets ?? 0);
  const allSetsDone = exercise != null && completedSets >= activeSets;
  const canGoBack = completedSets > 0 || exerciseIndex > 0;
  const forTimeSeconds = exercise?.formatSeconds ?? 600;

  const forTimeRemaining =
    formatTimer.phase === "idle" ? forTimeSeconds : formatTimer.remainingSeconds;
  const forTimeElapsed = 1 - forTimeRemaining / Math.max(1, forTimeSeconds);
  const formatProgress = isForTime
    ? Math.max(0, Math.min(1, (forTimeElapsed - 0.6) / 0.4))
    : 0;

  const formatTimerActive = isForTime && formatTimer.phase !== "idle";
  const resting = restTimer.phase !== "idle" || formatTimerActive;

  const heroMode = formatTimerActive
    ? formatTimer.phase === "finished"
      ? 2
      : 1
    : restTimer.phase === "idle"
      ? 0
      : restTimer.phase === "finished"
        ? 2
        : 1;
  const heroModeValue = useSharedValue(heroMode);
  const formatProgressValue = useSharedValue(formatProgress);

  useEffect(() => {
    heroModeValue.value = withTiming(heroMode, { duration: 300 });
  }, [heroMode, heroModeValue]);

  useEffect(() => {
    formatProgressValue.value = withTiming(formatProgress, { duration: 450 });
  }, [formatProgress, formatProgressValue]);

  const screenBg = useAnimatedStyle(() => {
    const colorProgress = interpolate(
      heroModeValue.value,
      [0, 1, 2],
      [0, 0.33 + formatProgressValue.value * 0.33, 1],
    );
    return {
      backgroundColor: interpolateColor(
        colorProgress,
        [0, 0.33, 0.66, 1],
        [theme.background, theme.accent, theme.success, theme.success],
      ),
    };
  });

  const heroInfoOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(heroModeValue.value, [0, 1, 2], [1, 0, 0]),
  }));

  const heroRestOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(heroModeValue.value, [0, 1, 2], [0, 1, 1]),
  }));

  const formatPrescription = (item: ExercisePrescription, suffix = "") => {
    const base =
      item.measurement === "time"
        ? formatTime(item.durationSeconds ?? 60)
        : `${item.reps} reps`;
    const weight =
      item.usesWeight && item.weight != null ? ` · ${item.weight} ${weightUnit}` : "";
    return `${base}${suffix}${weight}`;
  };

  const totalSets = sessionRoutine.exercises.reduce(
    (sum, item) => sum + (item.format === "for_time" ? 1 : item.sets),
    0,
  );
  const completedSetsBefore = sessionRoutine.exercises
    .slice(0, exerciseIndex)
    .reduce(
      (sum, item) => sum + (item.format === "for_time" ? 1 : item.sets),
      0,
    );
  const completedSetsTotal = completedSetsBefore + completedSets;
  const sessionProgress = totalSets > 0 ? completedSetsTotal / totalSets : 0;



  const prevPhaseRef = useRef(restTimer.phase);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = restTimer.phase;
    if (prev !== "finished" && restTimer.phase === "finished") {
      const endTime = restTimer.endTime;
      const justFinished = endTime != null && Date.now() - endTime < 1500;
      if (justFinished && AppState.currentState === "active") {
        if (Platform.OS !== "web") {
          Vibration.vibrate(400);
        }
        playBeep(restFinishSound);
      }
    }
  }, [restTimer.phase, restTimer.endTime, restFinishSound]);

  const prevFormatPhaseRef = useRef(formatTimer.phase);
  useEffect(() => {
    const prev = prevFormatPhaseRef.current;
    prevFormatPhaseRef.current = formatTimer.phase;
    if (prev !== "finished" && formatTimer.phase === "finished") {
      setCompletedSets((count) => Math.max(count, 1));
      const endTime = formatTimer.endTime;
      const justFinished = endTime != null && Date.now() - endTime < 1500;
      if (justFinished && AppState.currentState === "active") {
        if (Platform.OS !== "web") {
          Vibration.vibrate(400);
        }
        playBeep(restFinishSound);
      }
    }
  }, [formatTimer.phase, formatTimer.endTime, restFinishSound]);

  const stopRestTimer = restTimer.stop;

  useEffect(() => {
    setSessionRoutine(routine);
    setExerciseIndex(0);
    setCompletedSets(0);
    setDone(false);
    stopRestTimer();
    stopFormatTimer();
  }, [routine, stopRestTimer, stopFormatTimer]);

  useEffect(() => {
    stopFormatTimer();
  }, [exerciseIndex, stopFormatTimer]);

  const completeSet = () => {
    if (exercise == null) return;
    const nextCompleted = completedSets + 1;
    const closesWorkout = isLastExercise && nextCompleted >= exercise.sets;
    setCompletedSets(nextCompleted);
    playBeep(setDoneSound);
    if (closesWorkout) {
      restTimer.stop();
      stopFormatTimer();
      setDone(true);
      return;
    }
    restTimer.start(exercise.restSeconds);
  };

  const advance = () => {
    if (allSetsDone && isLastExercise) {
      setDone(true);
    } else if (allSetsDone) {
      setExerciseIndex((index) => index + 1);
      setCompletedSets(0);
    }
    restTimer.stop();
    stopFormatTimer();
  };

  const resetSession = () => {
    setSessionRoutine(routine);
    setExerciseIndex(0);
    setCompletedSets(0);
    setDone(false);
    restTimer.stop();
    stopFormatTimer();
  };

  const handleConfirmRestart = () => {
    setRestartModalVisible(false);
    resetSession();
  };

  const handleConfirmUndo = () => {
    setUndoModalVisible(false);
    restTimer.stop();
    stopFormatTimer();
    if (completedSets > 0) {
      setCompletedSets((count) => Math.max(0, count - 1));
      return;
    }
    if (exerciseIndex > 0) {
      const previous = sessionRoutine.exercises[exerciseIndex - 1];
      setExerciseIndex(exerciseIndex - 1);
      setCompletedSets(previous?.format === "for_time" ? 1 : (previous?.sets ?? 0));
    }
  };

  const handleForward = () => {
    setForwardModalVisible(true);
  };

  const handleConfirmForward = () => {
    setForwardModalVisible(false);
    if (allSetsDone) {
      advance();
      return;
    }
    setCompletedSets((count) => count + 1);
    playBeep(setDoneSound);
  };

  const getPrimaryLabel = () => {
    if (isForTime) {
      if (formatTimer.phase === "running") return "Detener";
      if (formatTimer.phase === "finished") {
        return isLastExercise ? "Terminar rutina" : "Siguiente ejercicio";
      }
      return "Iniciar";
    }
    if (restTimer.phase === "resting") return "Saltar descanso";
    if (restTimer.phase === "finished") {
      return allSetsDone
        ? isLastExercise
          ? "Terminar rutina"
          : "Siguiente ejercicio"
        : "Siguiente serie";
    }
    if (allSetsDone) {
      return isLastExercise ? "Terminar rutina" : "Siguiente ejercicio";
    }
    return `Completar serie ${completedSets + 1} de ${exercise?.sets ?? 0}`;
  };

  const getPrimaryIcon = (): ButtonIcon => {
    if (isForTime) {
      if (formatTimer.phase === "running") return "pause";
      if (formatTimer.phase === "finished") {
        return isLastExercise ? "flag-checkered" : "arrow-right";
      }
      return "play";
    }
    if (restTimer.phase === "resting") return "skip-forward";
    if (restTimer.phase === "finished") {
      return allSetsDone
        ? isLastExercise
          ? "flag-checkered"
          : "arrow-right"
        : "arrow-right";
    }
    if (allSetsDone) {
      return isLastExercise ? "flag-checkered" : "arrow-right";
    }
    return "check";
  };

  const primaryPhase = isForTime ? formatTimer.phase : restTimer.phase;
  const primaryIdle = primaryPhase === "idle";
  const primaryFinished = primaryPhase === "finished";

  const handlePrimary = () => {
    if (isForTime) {
      if (formatTimer.phase === "running") {
        formatTimer.stop();
        setCompletedSets(0);
        return;
      }
      if (formatTimer.phase === "finished") {
        advance();
        return;
      }
      formatTimer.start(forTimeSeconds);
      return;
    }
    if (restTimer.phase === "resting") {
      playBeep(setDoneSound);
      restTimer.finish();
      return;
    }
    if (restTimer.phase === "finished") {
      advance();
      return;
    }
    if (allSetsDone) {
      advance();
      return;
    }
    completeSet();
  };

  const insets = {
    top: contentTopInset ?? safeAreaInsets.top + TopInset,
  };

  const pip = ExpoPip.useIsInPip();

  const pipEndTime = useSharedValue(0);
  const pipRemaining = useSharedValue(0);

  useEffect(() => {
    pipEndTime.value = restTimer.endTime ?? 0;
    pipRemaining.value = restTimer.remainingSeconds;
  }, [
    restTimer.endTime,
    restTimer.remainingSeconds,
    pip.isInPipMode,
    pipEndTime,
    pipRemaining,
  ]);

  const pipFrame = useFrameCallback(() => {
    const end = pipEndTime.value;
    pipRemaining.value =
      end <= 0 ? 0 : Math.max(0, Math.ceil((end - Date.now()) / 1000));
  }, false);

  useEffect(() => {
    const active = restTimer.phase === "resting";
    pipFrame.setActive(active);
    if (!active) {
      const end = pipEndTime.value;
      pipRemaining.value =
        end <= 0 ? 0 : Math.max(0, Math.ceil((end - Date.now()) / 1000));
    }
  }, [restTimer.phase, pipFrame, pipEndTime, pipRemaining]);

  useEffect(() => {
    if (!pip.isInPipMode) return;
    const update = () => {
      const end = pipEndTime.value;
      pipRemaining.value =
        end <= 0 ? 0 : Math.max(0, Math.ceil((end - Date.now()) / 1000));
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [pip.isInPipMode, pipEndTime, pipRemaining]);

  const pipClockProps = useAnimatedProps(() => {
    const total = pipRemaining.value;
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    const text = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    return { text } as never;
  });

  const pipBgStyle = useAnimatedStyle(() => ({
    backgroundColor: pipRemaining.value <= 0 ? theme.success : theme.accent,
  }));

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const inRestPhase = restTimer.phase === "resting" || restTimer.phase === "finished";
    const pipEnabled = settings.backgroundPip && inRestPhase;
    if (pipEnabled) {
      try {
        ExpoPip.setPictureInPictureParams({
          autoEnterEnabled: true,
          width: PIP_WIDTH,
          height: PIP_HEIGHT,
          seamlessResizeEnabled: true,
        });
      } catch {}
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "background") {
          try {
            ExpoPip.enterPipMode({ width: PIP_WIDTH, height: PIP_HEIGHT });
          } catch {}
        }
      });
      return () => sub.remove();
    } else {
      try {
        ExpoPip.setPictureInPictureParams({ autoEnterEnabled: false });
      } catch {}
    }
    return undefined;
  }, [restTimer.phase, settings.backgroundPip]);

  if (pip.isInPipMode) {
    return (
      <Animated.View style={[styles.pipScreen, pipBgStyle]}>
        <Animated.View style={[styles.pipCard, pipBgStyle]}>
          <AnimatedTextInput
            editable={false}
            underlineColorAndroid="transparent"
            animatedProps={pipClockProps}
            defaultValue={formatTime(restTimer.remainingSeconds)}
            style={styles.pipTime}
          />
        </Animated.View>
      </Animated.View>
    );
  }





  return (
    <Animated.View style={[styles.screen, screenBg]}>
      <ScrollView style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingTop: insets.top,
            paddingBottom: safeAreaInsets.bottom + Spacing.four,
          },
        ]}
      >
        <View style={styles.container}>
          {done ? (
            <CompletionView totalSets={totalSets} onRestart={resetSession} />
          ) : sessionRoutine.exercises.length === 0 ? (
            <EmptyView />
          ) : (
            exercise != null && (
              <View style={styles.stack}>
                <View style={styles.header}>
                  <View style={styles.headerTop}>
                    <ThemedText
                      type="caps"
                      style={{
                        color: resting ? theme.onAccent : theme.textSecondary,
                      }}
                    >
                      Sesión de entrenamiento
                    </ThemedText>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setRestartModalVisible(true)}
                      style={({ pressed }) => [
                        styles.headerRestartButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText
                        type="smallBold"
                        style={styles.headerRestartText}
                      >
                        Reiniciar
                      </ThemedText>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Elegir rutina"
                    onPress={() => setSidebarVisible(true)}
                    style={({ pressed }) => [
                      styles.routineTitleButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    <ThemedText
                      type="heading"
                      numberOfLines={1}
                      style={[
                        styles.routineTitleText,
                        { color: resting ? theme.onAccent : theme.text },
                      ]}
                    >
                      {sessionRoutine.name}
                    </ThemedText>
                    <MaterialCommunityIcons
                      name="chevron-down"
                      size={22}
                      color={resting ? theme.onAccent : theme.textSecondary}
                    />
                  </Pressable>

                  <View style={styles.progressRow}>
                    <View
                      style={[
                        styles.progressTrack,
                        {
                          backgroundColor: resting
                            ? "rgba(0, 0, 0, 0.35)"
                            : theme.backgroundSelected,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: resting
                              ? theme.onAccent
                              : theme.accent,
                            width: `${sessionProgress * 100}%`,
                          },
                        ]}
                      />
                    </View>
                    <ThemedText
                      type="small"
                      style={[
                        styles.progressLabel,
                        { color: resting ? theme.onAccent : theme.textSecondary },
                      ]}
                    >
                      {completedSetsTotal}/{totalSets} series
                    </ThemedText>
                  </View>
                </View>



                {restTimer.notificationPermission === false ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Activar notificaciones de descanso"
                    onPress={() => {
                      restTimer.requestNotificationPermission().then((granted) => {
                        if (!granted) openNotificationSettings();
                      });
                    }}
                    style={({ pressed }) => [
                      styles.notificationBanner,
                      { backgroundColor: theme.accentSoft },
                      pressed && styles.pressed,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="bell-off-outline"
                      size={18}
                      color={theme.accent}
                    />
                    <ThemedText type="small" style={styles.notificationBannerText}>
                      Activa las notificaciones para que te avise al terminar el descanso
                    </ThemedText>
                  </Pressable>
                ) : null}

                {Platform.OS === "android" &&
                restTimer.notificationPermission === true &&
                !exactAlarmHintDismissed ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Permitir alarmas exactas"
                    onPress={() => {
                      setExactAlarmHintDismissed(true);
                      AsyncStorage.setItem(EXACT_ALARM_HINT_KEY, "1").catch(() => {});
                      openExactAlarmSettings();
                    }}
                    style={({ pressed }) => [
                      styles.notificationBanner,
                      { backgroundColor: theme.accentSoft },
                      pressed && styles.pressed,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="clock-alert-outline"
                      size={18}
                      color={theme.accent}
                    />
                    <ThemedText type="small" style={styles.notificationBannerText}>
                      Permite las alarmas exactas para que el descanso avise puntual en segundo plano
                    </ThemedText>
                  </Pressable>
                ) : null}

                <Animated.View style={styles.hero}>
                  <View style={styles.heroBody}>
                    <Animated.View style={[styles.heroInfo, heroInfoOpacity]}>
                      <View
                        style={[
                          styles.heroChip,
                          { backgroundColor: theme.accentSoft },
                        ]}
                      >
                        <ThemedText
                          type="caps"
                          style={[styles.heroChipText, { color: theme.accent }]}
                        >
                          {isForTime
                            ? allSetsDone
                              ? "For time completado"
                              : "For time"
                            : allSetsDone
                              ? "Series completadas"
                              : `Serie ${completedSets + 1} de ${exercise.sets}`}
                        </ThemedText>
                      </View>
                      {isMulti ? (
                        <>
                          <ThemedText style={styles.heroTitle}>
                            {exercise.seriesName || "Serie"}
                          </ThemedText>
                          <View style={styles.extraExercises}>
                            {prescriptions.map((item, index) => (
                              <View key={item.id} style={styles.extraExerciseRow}>
                                <ThemedText style={styles.extraExerciseName}>
                                  {index + 1}. {item.name || "Sin nombre"}
                                </ThemedText>
                                <ThemedText
                                  type="small"
                                  themeColor="textSecondary"
                                  style={styles.extraExerciseText}
                                >
                                  {formatPrescription(item)}
                                </ThemedText>
                              </View>
                            ))}
                          </View>
                        </>
                      ) : (
                        <>
                          <ThemedText style={styles.heroTitle}>
                            {exercise.name || "Sin nombre"}
                          </ThemedText>
                          <ThemedText
                            themeColor="textSecondary"
                            style={styles.heroMeta}
                          >
                            {isForTime
                              ? `Por tiempo · ${formatTime(forTimeSeconds)}`
                              : formatPrescription(exercise, " por serie")}
                          </ThemedText>
                        </>
                      )}
                      {!isForTime ? (
                        <View style={styles.setRow}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              completedSets > 0
                                ? "Volver a la serie anterior"
                                : "Volver al ejercicio anterior"
                            }
                            disabled={!canGoBack}
                            onPress={() => setUndoModalVisible(true)}
                            hitSlop={8}
                            style={({ pressed }) => [
                              styles.setArrow,
                              { borderColor: theme.border },
                              !canGoBack && styles.setArrowDisabled,
                              pressed && styles.pressed,
                            ]}
                          >
                            <MaterialCommunityIcons
                              name="chevron-left"
                              size={24}
                              color={theme.accent}
                            />
                          </Pressable>
                          <SetDots total={exercise.sets} completed={completedSets} />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={
                              allSetsDone
                                ? "Ir al siguiente ejercicio"
                                : "Completar siguiente serie"
                            }
                            onPress={handleForward}
                            hitSlop={8}
                            style={({ pressed }) => [
                              styles.setArrow,
                              { borderColor: theme.border },
                              pressed && styles.pressed,
                            ]}
                          >
                            <MaterialCommunityIcons
                              name="chevron-right"
                              size={24}
                              color={theme.accent}
                            />
                          </Pressable>
                        </View>
                      ) : null}
                      {!isForTime ? (
                        <RestTimer
                          phase="idle"
                          remainingSeconds={restTimer.remainingSeconds}
                          durationSeconds={exercise.restSeconds}
                          onAdjustSeconds={restTimer.adjust}
                        />
                      ) : null}
                    </Animated.View>

                    {isForTime ? (
                      <Animated.View
                        pointerEvents={formatTimer.phase === "idle" ? "none" : "auto"}
                        style={[styles.heroOverlay, heroRestOpacity]}
                      >
                        <RestTimer
                          variant="format"
                          phase={
                            formatTimer.phase === "finished" ? "finished" : "resting"
                          }
                          remainingSeconds={forTimeRemaining}
                          durationSeconds={forTimeSeconds}
                        />
                      </Animated.View>
                    ) : (
                      <Animated.View
                        pointerEvents={restTimer.phase === "idle" ? "none" : "auto"}
                        style={[styles.heroOverlay, heroRestOpacity]}
                      >
                        <RestTimer
                          phase={restTimer.phase}
                          remainingSeconds={restTimer.remainingSeconds}
                          durationSeconds={exercise.restSeconds}
                          onAdjustSeconds={restTimer.adjust}
                        />
                      </Animated.View>
                    )}
                  </View>

                  <View style={styles.heroAction}>
                    <Button
                      label={getPrimaryLabel()}
                      icon={getPrimaryIcon()}
                      variant={primaryIdle ? "primary" : "dark"}
                      labelColor={
                        primaryIdle
                          ? undefined
                          : primaryFinished
                            ? theme.success
                            : theme.accent
                      }
                      onPress={handlePrimary}
                    />
                  </View>
                </Animated.View>
              </View>
            )
          )}
        </View>
      </ScrollView>

      <Modal
        visible={restartModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRestartModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ThemedView
            type="backgroundElement"
            style={[styles.modalCard, { borderColor: theme.border }]}
          >
            <ThemedText type="heading" style={styles.modalTitle}>
              ¿Reiniciar entrenamiento?
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.modalText}
            >
              Perderás el progreso de esta sesión. Tu rutina no se modifica.
            </ThemedText>
            <View style={styles.modalActions}>
              <Button
                label="Cancelar"
                variant="ghost"
                size="md"
                onPress={() => setRestartModalVisible(false)}
                style={styles.modalButton}
              />
              <Button
                label="Sí, reiniciar"
                variant="danger"
                size="md"
                onPress={handleConfirmRestart}
                style={styles.modalButton}
              />
            </View>
          </ThemedView>
        </View>
      </Modal>
      <Modal
        visible={undoModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUndoModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ThemedView
            type="backgroundElement"
            style={[styles.modalCard, { borderColor: theme.border }]}
          >
            <ThemedText type="heading" style={styles.modalTitle}>
              {completedSets > 0
                ? "¿Volver a la serie anterior?"
                : "¿Volver al ejercicio anterior?"}
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.modalText}
            >
              {completedSets > 0
                ? `Regresarás a la serie ${completedSets} de ${exercise?.sets ?? 0}.`
                : `Volverás a "${sessionRoutine.exercises[exerciseIndex - 1]?.name ?? "el ejercicio anterior"}".`}{" "}
              El descanso actual se detendrá.
            </ThemedText>
            <View style={styles.modalActions}>
              <Button
                label="Cancelar"
                variant="ghost"
                size="md"
                onPress={() => setUndoModalVisible(false)}
                style={styles.modalButton}
              />
              <Button
                label="Sí, volver"
                variant="danger"
                size="md"
                onPress={handleConfirmUndo}
                style={styles.modalButton}
              />
            </View>
          </ThemedView>
        </View>
      </Modal>
      <Modal
        visible={forwardModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForwardModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ThemedView
            type="backgroundElement"
            style={[styles.modalCard, { borderColor: theme.border }]}
          >
            <ThemedText type="heading" style={styles.modalTitle}>
              {allSetsDone
                ? isLastExercise
                  ? "¿Terminar rutina?"
                  : "¿Pasar al siguiente ejercicio?"
                : "¿Completar la serie?"}
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.modalText}
            >
              {allSetsDone
                ? isLastExercise
                  ? "Marcarás la rutina como terminada."
                  : `Avanzarás a "${sessionRoutine.exercises[exerciseIndex + 1]?.name ?? "siguiente ejercicio"}" sin iniciar descanso.`
                : `Marcarás la serie ${completedSets + 1} de ${exercise?.sets ?? 0} como completada sin iniciar descanso.`}
            </ThemedText>
            <View style={styles.modalActions}>
              <Button
                label="Cancelar"
                variant="ghost"
                size="md"
                onPress={() => setForwardModalVisible(false)}
                style={styles.modalButton}
              />
              <Button
                label="Sí, avanzar"
                variant="primary"
                size="md"
                onPress={handleConfirmForward}
                style={styles.modalButton}
              />
            </View>
          </ThemedView>
        </View>
      </Modal>
      <RoutineSidebar
        visible={sidebarVisible}
        onClose={() => setSidebarVisible(false)}
        onRequestSave={() => {
          setSidebarVisible(false);
          setSaveVisible(true);
        }}
      />
      <RoutineSaveDialog
        visible={saveVisible}
        onClose={() => setSaveVisible(false)}
      />
    </Animated.View>
  );
}

type SetDotsProps = {
  total: number;
  completed: number;
};

function SetDots({ total, completed }: SetDotsProps) {
  const theme = useTheme();
  const [contentWidth, setContentWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const canCenter =
    contentWidth > 0 && viewportWidth > 0 && contentWidth <= viewportWidth;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.dotsScroll}
      onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
      onContentSizeChange={(width) => setContentWidth(width)}
      contentContainerStyle={[styles.dots, canCenter && styles.dotsCenter]}
    >
      {Array.from({ length: total }, (_, index) => {
        const isDone = index < completed;
        const isCurrent = index === completed;
        return (
          <View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor: isDone
                  ? theme.accent
                  : theme.backgroundSelected,
                borderColor: isCurrent
                  ? theme.accent
                  : theme.backgroundSelected,
                borderWidth: isCurrent ? 2 : 0,
              },
            ]}
          />
        );
      })}
    </ScrollView>
  );
}

function CompletionView({
  totalSets,
  onRestart,
}: {
  totalSets: number;
  onRestart: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.doneBadge, { backgroundColor: theme.successSoft }]}>
        <ThemedText type="heading" style={{ color: theme.success }}>
          ✓
        </ThemedText>
      </View>
      <ThemedText type="heading" style={styles.centerText}>
        ¡Rutina completada!
      </ThemedText>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.centerText}
      >
        Completaste {totalSets} series. Buen trabajo.
      </ThemedText>
      <Button
        label="Empezar de nuevo"
        onPress={onRestart}
        style={styles.restartButton}
      />
    </View>
  );
}

function EmptyView() {
  return (
    <View style={styles.center}>
      <ThemedText type="heading" style={styles.centerText}>
        Tu rutina está vacía
      </ThemedText>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.centerText}
      >
        Agrega ejercicios en la pestaña «Programa» para empezar a entrenar.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    flexDirection: "row",
    justifyContent: "center",
    paddingHorizontal: Spacing.five,
  },
  container: {
    flex: 1,
    maxWidth: MaxContentWidth,
    flexGrow: 1,
    paddingTop: 40,
  },
  stack: {
    flex: 1,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.two,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  headerRestartButton: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderWidth: 1,
    borderColor: "#F04438",
    borderRadius: Radius.md,
  },
  headerRestartText: {
    color: "#F04438",
  },
  routineTitleButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
    alignSelf: "flex-start",
  },
  routineTitleText: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    flex: 1,
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  progressLabel: {
    fontVariant: ["tabular-nums"],
  },
  hero: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.three,
  },
  heroBody: {
    flex: 1,
  },
  heroAction: {
    alignSelf: "stretch",
  },
  heroInfo: {
    alignItems: "center",
    gap: Spacing.three,
  },
  heroOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  heroChip: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
  },
  heroChipText: {
    color: "#A3E635",
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: 700,
    textAlign: "center",
  },
  heroMeta: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  extraExercises: {
    alignItems: "center",
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  extraExerciseRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  extraExerciseName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: 600,
  },
  extraExerciseText: {
    textAlign: "center",
  },
  dotsScroll: {
    alignSelf: "stretch",
    marginTop: Spacing.one,
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    alignSelf: "stretch",
  },
  setArrow: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  setArrowDisabled: {
    opacity: 0.35,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  dotsCenter: {
    flexGrow: 1,
    justifyContent: "center",
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.three,
    paddingVertical: Spacing.six,
  },
  centerText: {
    textAlign: "center",
  },
  doneBadge: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  restartButton: {
    marginTop: Spacing.two,
  },
  pipScreen: {
    flex: 1,
  },
  pipCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pipTime: {
    color: "#000000",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: 700,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
    padding: 0,
  },
  notificationBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.md,
    marginBottom: Spacing.three,
  },
  notificationBannerText: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.four,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: Radius.xl,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalTitle: {
    textAlign: "center",
  },
  modalText: {
    textAlign: "center",
  },
  modalActions: {
    flexDirection: "row",
    gap: Spacing.two,
  },
  modalButton: {
    flex: 1,
  },
});