import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
  Vibration,
} from 'react-native';
import { onValue, ref } from 'firebase/database';
import { database } from '../config/firebase';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { 
  requestNotificationPermissions, 
  sendFireNotification, 
  sendGasNotification,
  sendAlarmNotification,
  sendSafeNotification,
  setupNotificationListener,
  setupInAppNotificationListener
} from '../config/notifications';

const DashboardScreen = ({ navigation }) => {
  const [gasLevel, setGasLevel] = useState(0);
  const [fireDetected, setFireDetected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sosCountdown, setSosCountdown] = useState(0);
  const [userLocation, setUserLocation] = useState(null);
  const [userEmail, setUserEmail] = useState('');
  const [flameValue, setFlameValue] = useState(0);
  const [alarmActive, setAlarmActive] = useState(false);
  const [temperature, setTemperature] = useState(0);
  const [humidity, setHumidity] = useState(0);
  const [lastNotification, setLastNotification] = useState(null);
  const countdownInterval = useRef(null);
  const notificationListener = useRef(null);
  const inAppNotificationListener = useRef(null);

  // Initialize notifications and setup listeners
  useEffect(() => {
    (async () => {
      const hasPermission = await requestNotificationPermissions();
      if (!hasPermission) {
        Alert.alert('Permission Required', 'Notification permissions are required for emergency alerts');
      }
    })();

    // Setup notification listeners
    notificationListener.current = setupNotificationListener((response) => {
      if (response.emergency) {
        Vibration.vibrate([0, 500, 500, 500]);
        if (response.type === 'fire') {
          Alert.alert('🔥 Fire Emergency', 'Fire detected! Please evacuate immediately!');
        } else if (response.type === 'gas') {
          Alert.alert('⚠️ Gas Emergency', 'Gas leak detected! Ventilate area immediately!');
        }
      }
    });

    inAppNotificationListener.current = setupInAppNotificationListener((response, notification) => {
      setLastNotification(notification.request.content);
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (inAppNotificationListener.current) {
        inAppNotificationListener.current.remove();
      }
    };
  }, []);

  // Get user email
  useEffect(() => {
    if (auth.currentUser) {
      setUserEmail(auth.currentUser.email);
    }
  }, []);

  // Fetch user location
  useEffect(() => {
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission denied', 'Location permission is required for emergency services');
          return;
        }

        let location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
      } catch (error) {
        console.log('Location error:', error);
      }
    })();
  }, []);

  // Listen to Firebase Realtime Database for sensor data
  useEffect(() => {
    const sensorRef = ref(database, 'sensorData');
    const alarmRef = ref(database, 'fireAlarmStatus');
    
    const unsubscribeSensor = onValue(sensorRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setGasLevel(data.gasValue || 0);
        setFireDetected(data.fireDetected || false);
        setFlameValue(data.flameValue || 0);
        setTemperature(data.temperature || 0);
        setHumidity(data.humidity || 0);
        
        // Check for emergency notifications
        const prevFireDetected = fireDetected;
        const prevGasLevel = gasLevel;
        
        // Send notifications for new detections
        if (data.fireDetected && !prevFireDetected) {
          sendFireNotification();
          Vibration.vibrate([0, 500, 500, 500]);
        }
        
        if ((data.gasValue > 2000) && prevGasLevel <= 2000) {
          sendGasNotification();
          Vibration.vibrate([0, 200, 200, 200]);
        }
      } else {
        // Fallback simulation if no data available
        simulateSensorData();
      }
      setLoading(false);
    });

    const unsubscribeAlarm = onValue(alarmRef, (snapshot) => {
      const alarmData = snapshot.val();
      if (alarmData) {
        const prevAlarmActive = alarmActive;
        setAlarmActive(alarmData.active || false);
        
        // Send alarm notification when activated
        if (alarmData.active && !prevAlarmActive) {
          sendAlarmNotification();
          Vibration.vibrate([0, 1000, 1000, 1000]);
        }
        
        // Send safe notification when deactivated
        if (!alarmData.active && prevAlarmActive) {
          sendSafeNotification();
        }
      }
    });

    return () => {
      unsubscribeSensor();
      unsubscribeAlarm();
    };
  }, [fireDetected, gasLevel, alarmActive]);

  // Simulate sensor data for fallback
  const simulateSensorData = () => {
    const interval = setInterval(() => {
      setGasLevel(Math.floor(Math.random() * 500));
      setFireDetected(Math.random() > 0.7);
    }, 3000);

    return () => clearInterval(interval);
  };

  // Calculate status based on sensor readings
  const getStatus = () => {
    if (alarmActive || fireDetected || gasLevel > 2000) {
      return 'DANGER';
    }
    return 'SAFE';
  };

  const getStatusColor = () => {
    if (alarmActive) return '#dc2626';
    return getStatus() === 'SAFE' ? '#10b981' : '#ef4444';
  };

  const getAlarmStatus = () => {
    if (alarmActive) return 'ALARM ACTIVE';
    return getStatus();
  };

  // Handle SOS button press
  const handleSOS = () => {
    if (getStatus() !== 'DANGER') {
      Alert.alert('SOS', 'SOS is only available when danger is detected');
      return;
    }

    // Start 5-second countdown
    setSosCountdown(5);
    
    countdownInterval.current = setInterval(() => {
      setSosCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownInterval.current);
          executeEmergencyActions();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Cancel SOS countdown
  const cancelSOS = () => {
    if (countdownInterval.current) {
      clearInterval(countdownInterval.current);
      setSosCountdown(0);
    }
  };

  // Execute emergency actions
  const executeEmergencyActions = async () => {
    try {
      // Open dialer
      Linking.openURL('tel:112');

      // Send SMS
      const isAvailable = await SMS.isAvailableAsync();
      if (isAvailable && userLocation) {
        const message = `Emergency! Fire or gas detected. Location: ${userLocation.latitude}, ${userLocation.longitude}`;
        await SMS.sendSMSAsync(['+911234567890'], message);
      }
    } catch (error) {
      console.log('Emergency action error:', error);
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      Alert.alert('Logout Error', error.message);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }

  const status = getStatus();
  const statusColor = getStatusColor();
  const alarmStatus = getAlarmStatus();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🔥 Smart Alert</Text>
        <View style={styles.userInfo}>
          <Text style={styles.email}>{userEmail}</Text>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Status Card */}
      <View style={[styles.statusCard, { borderColor: statusColor, backgroundColor: alarmActive ? '#1f2937' : '#1e293b' }]}>
        <Text style={[styles.statusText, { color: statusColor }]}>
          {alarmStatus}
        </Text>
        <Text style={styles.statusSubtext}>
          {alarmActive ? '🚨 Alarm system activated!' : status === 'SAFE' ? 'All systems normal' : 'Emergency detected!'}
        </Text>
        {lastNotification && (
          <Text style={styles.notificationText}>
            📢 {lastNotification.title}
          </Text>
        )}
      </View>

      {/* Enhanced Sensor Data */}
      <View style={styles.sensorContainer}>
        <View style={styles.sensorCard}>
          <Text style={styles.sensorTitle}>🔥 Flame Sensor</Text>
          <Text style={styles.sensorValue}>{flameValue}</Text>
          <Text style={[styles.detectionText, { color: fireDetected ? '#ef4444' : '#10b981' }]}>
            {fireDetected ? 'FIRE DETECTED' : 'No Flame'}
          </Text>
        </View>

        <View style={styles.sensorCard}>
          <Text style={styles.sensorTitle}>⚠️ Gas Level</Text>
          <Text style={styles.sensorValue}>{gasLevel}</Text>
          <View style={styles.progressBar}>
            <View 
              style={[
                styles.progressFill, 
                { 
                  width: `${Math.min((gasLevel / 4095) * 100, 100)}%`,
                  backgroundColor: gasLevel > 2000 ? '#ef4444' : '#10b981'
                }
              ]} 
            />
          </View>
        </View>
      </View>

      {/* Environmental Data */}
      <View style={styles.sensorContainer}>
        <View style={styles.sensorCard}>
          <Text style={styles.sensorTitle}>🌡️ Temperature</Text>
          <Text style={styles.sensorValue}>{temperature.toFixed(1)}°C</Text>
        </View>

        <View style={styles.sensorCard}>
          <Text style={styles.sensorTitle}>💧 Humidity</Text>
          <Text style={styles.sensorValue}>{humidity.toFixed(1)}%</Text>
        </View>
      </View>

      {/* SOS Button */}
      <View style={styles.sosContainer}>
        {sosCountdown > 0 ? (
          <View style={styles.countdownContainer}>
            <Text style={styles.countdownText}>Emergency in {sosCountdown}...</Text>
            <TouchableOpacity onPress={cancelSOS} style={styles.cancelButton}>
              <Text style={styles.cancelButtonText}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity 
            onPress={handleSOS}
            style={[
              styles.sosButton,
              { backgroundColor: status === 'DANGER' ? '#ef4444' : '#7f1d1d' }
            ]}
            disabled={status !== 'DANGER'}
          >
            <Text style={styles.sosButtonText}>SOS</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={styles.historyButton}
          onPress={() => navigation.navigate('History')}
        >
          <Text style={styles.historyButtonText}>View History</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.monitoringButton}
          onPress={() => navigation.navigate('Monitoring')}
        >
          <Text style={styles.monitoringButtonText}>Live Monitoring</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  userInfo: {
    alignItems: 'flex-end',
  },
  email: {
    color: '#64748b',
    fontSize: 12,
    marginBottom: 5,
  },
  logoutButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 5,
  },
  logoutText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusCard: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 30,
  },
  statusText: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  statusSubtext: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
  },
  notificationText: {
    color: '#fbbf24',
    fontSize: 12,
    marginTop: 5,
    fontStyle: 'italic',
  },
  sensorContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  sensorCard: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 15,
    flex: 0.48,
    alignItems: 'center',
  },
  sensorTitle: {
    color: '#64748b',
    fontSize: 14,
    marginBottom: 10,
  },
  sensorValue: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  detectionText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#334155',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  sosContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  sosButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sosButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  countdownContainer: {
    alignItems: 'center',
  },
  countdownText: {
    color: '#ef4444',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  cancelButton: {
    backgroundColor: '#64748b',
    paddingHorizontal: 30,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cancelButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyButton: {
    backgroundColor: '#334155',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    flex: 1,
  },
  historyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  monitoringButton: {
    backgroundColor: '#3b82f6',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    flex: 1,
  },
  monitoringButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default DashboardScreen;
