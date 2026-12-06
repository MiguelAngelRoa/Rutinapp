import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

export type FormatPhase = 'idle' | 'running' | 'finished';

const FORMAT_CHANNEL_ID = 'format-v2';
const FORMAT_SOUND = 'silbato.mp3';

async function ensureFormatChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(FORMAT_CHANNEL_ID, {
    name: 'For time',
    description: 'Avisa cuando termina el tiempo límite',
    importance: Notifications.AndroidImportance.HIGH,
    sound: FORMAT_SOUND,
  });
}

async function canUseNotifications(): Promise<boolean> {
  const permission = await Notifications.getPermissionsAsync();
  return (
    permission.granted ||
    permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

export function useFormatTimer() {
  const [endTime, setEndTime] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [phase, setPhase] = useState<FormatPhase>('idle');
  const notificationRef = useRef<string | null>(null);
  const scheduleTokenRef = useRef(0);

  const cancelNotification = useCallback(async () => {
    if (notificationRef.current == null) return;
    const id = notificationRef.current;
    notificationRef.current = null;
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Best-effort: the notification may already be delivered.
    }
  }, []);

  const stop = useCallback(() => {
    scheduleTokenRef.current += 1;
    setEndTime(null);
    setPhase('idle');
    cancelNotification();
  }, [cancelNotification]);

  const start = useCallback(
    (durationSeconds: number) => {
      scheduleTokenRef.current += 1;
      const token = scheduleTokenRef.current;
      cancelNotification();
      const end = Date.now() + Math.max(1, durationSeconds) * 1000;
      setEndTime(end);
      setNow(Date.now());
      setPhase('running');

      if (Platform.OS === 'web') return;

      void (async () => {
        try {
          if (!(await canUseNotifications())) return;
          await ensureFormatChannel();
          const id = await Notifications.scheduleNotificationAsync({
            content: {
              title: '¡For time terminado!',
              body: 'Se acabó el tiempo de la serie.',
              data: { kind: 'format' },
              sound: FORMAT_SOUND,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              channelId: FORMAT_CHANNEL_ID,
              date: new Date(end),
            },
          });
          if (scheduleTokenRef.current !== token) {
            Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
            return;
          }
          notificationRef.current = id;
        } catch {
          // Best-effort: the timer works even without notifications.
        }
      })();
    },
    [cancelNotification],
  );

  useEffect(() => {
    return () => {
      scheduleTokenRef.current += 1;
      cancelNotification();
    };
  }, [cancelNotification]);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => subscription.remove();
  }, []);

  const remainingSeconds =
    endTime == null ? 0 : Math.max(0, Math.ceil((endTime - now) / 1000));

  useEffect(() => {
    if (phase === 'running' && endTime != null && remainingSeconds === 0) {
      setPhase('finished');
    }
  }, [phase, endTime, remainingSeconds]);

  return {
    phase,
    endTime,
    remainingSeconds,
    start,
    stop,
  };
}
