import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Request notification permissions
export const requestNotificationPermissions = async () => {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('fire-alarm', {
      name: 'Fire Alarm',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#ef4444',
    });
  }

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
};

// Send emergency notification
export const sendEmergencyNotification = async (type, message) => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🚨 EMERGENCY ALERT',
      body: message,
      data: { type: 'emergency', alertType: type },
      sound: 'default',
      priority: Notifications.AndroidImportance.HIGH,
      vibrate: [0, 250, 250, 250],
    },
    trigger: null, // Show immediately
  });
};

// Send fire detected notification
export const sendFireNotification = async () => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔥 FIRE DETECTED!',
      body: 'Fire has been detected by the sensor system. Please evacuate immediately!',
      data: { type: 'fire', emergency: true },
      sound: 'default',
      priority: Notifications.AndroidImportance.HIGH,
      vibrate: [0, 100, 100, 100, 100, 100],
    },
    trigger: null,
  });
};

// Send gas leak notification
export const sendGasNotification = async () => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '⚠️ GAS LEAK DETECTED!',
      body: 'Gas leak detected. Ventilate the area immediately and avoid open flames!',
      data: { type: 'gas', emergency: true },
      sound: 'default',
      priority: Notifications.AndroidImportance.HIGH,
      vibrate: [0, 200, 200, 200],
    },
    trigger: null,
  });
};

// Send system status notification
export const sendStatusNotification = async (status) => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🔥 Smart Alert System',
      body: `System status: ${status}`,
      data: { type: 'status', status: status },
      sound: 'default',
    },
    trigger: null,
  });
};

// Send alarm activated notification
export const sendAlarmNotification = async () => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🚨 ALARM ACTIVATED',
      body: 'Fire alarm system has been activated. Emergency services have been notified.',
      data: { type: 'alarm', emergency: true },
      sound: 'default',
      priority: Notifications.AndroidImportance.HIGH,
      vibrate: [0, 500, 500, 500, 500, 500],
    },
    trigger: null,
  });
};

// Send system safe notification
export const sendSafeNotification = async () => {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '✅ System Safe',
      body: 'All sensors are now reading normal. The area is safe.',
      data: { type: 'safe' },
      sound: 'default',
    },
    trigger: null,
  });
};

// Get notification listener
export const setupNotificationListener = (callback) => {
  return Notifications.addNotificationResponseReceivedListener(response => {
    const { type, emergency, alertType } = response.notification.request.content.data;
    callback({ type, emergency, alertType });
  });
};

// Get in-app notification listener
export const setupInAppNotificationListener = (callback) => {
  return Notifications.addNotificationReceivedListener(notification => {
    const { type, emergency, alertType } = notification.request.content.data;
    callback({ type, emergency, alertType }, notification);
  });
};
