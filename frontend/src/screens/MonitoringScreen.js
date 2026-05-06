import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { onValue, ref, set } from 'firebase/database';
import { database } from '../config/firebase';
import { auth } from '../config/firebase';
import axios from 'axios';

const MonitoringScreen = ({ navigation }) => {
  const [systemStatus, setSystemStatus] = useState('LOADING');
  const [sensorData, setSensorData] = useState({});
  const [emergencyLogs, setEmergencyLogs] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch real-time system status
  useEffect(() => {
    const statusRef = ref(database, '/systemStatus');
    const unsubscribe = onValue(statusRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setSystemStatus(data.alarmActive ? 'EMERGENCY' : 'NORMAL');
        setSensorData(data);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch emergency logs
  useEffect(() => {
    fetchEmergencyLogs();
    fetchSystemHealth();
  }, []);

  const fetchEmergencyLogs = async () => {
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await axios.get('http://YOUR_BACKEND_URL:3000/emergency-logs', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setEmergencyLogs(response.data.data || []);
    } catch (error) {
      console.log('Error fetching emergency logs:', error);
    }
  };

  const fetchSystemHealth = async () => {
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await axios.get('http://YOUR_BACKEND_URL:3000/system-health', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setSystemHealth(response.data.data);
    } catch (error) {
      console.log('Error fetching system health:', error);
    }
  };

  const handleResetEmergency = async () => {
    Alert.alert(
      'Reset Emergency',
      'Are you sure you want to reset the emergency state?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await auth.currentUser.getIdToken();
              await axios.post('http://YOUR_BACKEND_URL:3000/reset-emergency', {}, {
                headers: { 'Authorization': `Bearer ${token}` }
              });
              
              // Also reset Firebase alarm status
              await set(ref(database, '/fireAlarmStatus'), {
                active: false,
                fireDetected: false,
                gasDetected: false,
                lastTriggered: null,
              });
              
              Alert.alert('Success', 'Emergency state reset successfully');
              fetchSystemHealth();
            } catch (error) {
              Alert.alert('Error', 'Failed to reset emergency state');
            }
          }
        }
      ]
    );
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchEmergencyLogs();
    fetchSystemHealth();
    setTimeout(() => setRefreshing(false), 1000);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'EMERGENCY': return '#dc2626';
      case 'WARNING': return '#f59e0b';
      case 'NORMAL': return '#10b981';
      default: return '#64748b';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'HIGH': return '#dc2626';
      case 'MEDIUM': return '#f59e0b';
      case 'LOW': return '#3b82f6';
      default: return '#64748b';
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Live Monitoring</Text>
        <TouchableOpacity onPress={handleRefresh}>
          <Text style={styles.refreshButton}>↻</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* System Status Card */}
        <View style={[styles.statusCard, { borderColor: getStatusColor(systemStatus) }]}>
          <Text style={[styles.statusText, { color: getStatusColor(systemStatus) }]}>
            {systemStatus}
          </Text>
          <Text style={styles.statusSubtext}>
            System Status: {systemHealth?.systemStatus || 'Unknown'}
          </Text>
          {systemHealth?.lastReading && (
            <Text style={styles.lastReading}>
              Last Reading: {new Date(systemHealth.lastReading).toLocaleString()}
            </Text>
          )}
        </View>

        {/* Real-time Sensor Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📊 Real-time Sensor Data</Text>
          <View style={styles.dataGrid}>
            <View style={styles.dataItem}>
              <Text style={styles.dataLabel}>🔥 Flame</Text>
              <Text style={styles.dataValue}>{sensorData.flameValue || 0}</Text>
              <Text style={styles.dataStatus}>
                {sensorData.fireDetected ? 'DETECTED' : 'CLEAR'}
              </Text>
            </View>
            <View style={styles.dataItem}>
              <Text style={styles.dataLabel}>⚠️ Gas</Text>
              <Text style={styles.dataValue}>{sensorData.gasValue || 0}</Text>
              <Text style={styles.dataStatus}>
                {sensorData.gasDetected ? 'DETECTED' : 'NORMAL'}
              </Text>
            </View>
            <View style={styles.dataItem}>
              <Text style={styles.dataLabel}>🌡️ Temp</Text>
              <Text style={styles.dataValue}>{sensorData.temperature?.toFixed(1) || 0}°C</Text>
            </View>
            <View style={styles.dataItem}>
              <Text style={styles.dataLabel}>💧 Humidity</Text>
              <Text style={styles.dataValue}>{sensorData.humidity?.toFixed(1) || 0}%</Text>
            </View>
          </View>
        </View>

        {/* System Health */}
        {systemHealth && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🏥 System Health</Text>
            <View style={styles.healthCard}>
              <View style={styles.healthItem}>
                <Text style={styles.healthLabel}>Sensor Status:</Text>
                <Text style={[styles.healthValue, { color: systemHealth.sensorStatus === 'ACTIVE' ? '#10b981' : '#ef4444' }]}>
                  {systemHealth.sensorStatus}
                </Text>
              </View>
              <View style={styles.healthItem}>
                <Text style={styles.healthLabel}>Emergency Count:</Text>
                <Text style={styles.healthValue}>{systemHealth.emergencyCount}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Emergency Logs */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🚨 Emergency Logs</Text>
            {systemStatus === 'EMERGENCY' && (
              <TouchableOpacity 
                style={styles.resetButton}
                onPress={handleResetEmergency}
              >
                <Text style={styles.resetButtonText}>Reset</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {emergencyLogs.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No emergency logs</Text>
            </View>
          ) : (
            emergencyLogs.map((log) => (
              <View key={log.id} style={styles.logItem}>
                <View style={styles.logHeader}>
                  <Text style={[styles.logType, { color: getSeverityColor(log.severity) }]}>
                    {log.type}
                  </Text>
                  <Text style={styles.logTime}>
                    {new Date(log.timestamp).toLocaleString()}
                  </Text>
                </View>
                <Text style={styles.logMessage}>{log.message}</Text>
                <View style={styles.logFooter}>
                  <Text style={[styles.logSeverity, { color: getSeverityColor(log.severity) }]}>
                    {log.severity}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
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
    marginBottom: 20,
  },
  backButton: {
    color: '#3b82f6',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  refreshButton: {
    color: '#3b82f6',
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusCard: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 20,
  },
  statusText: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  statusSubtext: {
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
  },
  lastReading: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 5,
  },
  section: {
    marginBottom: 25,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  dataGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  dataItem: {
    backgroundColor: '#1e293b',
    padding: 15,
    borderRadius: 10,
    width: '48%',
    alignItems: 'center',
    marginBottom: 10,
  },
  dataLabel: {
    color: '#64748b',
    fontSize: 12,
    marginBottom: 5,
  },
  dataValue: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  dataStatus: {
    color: '#64748b',
    fontSize: 10,
  },
  healthCard: {
    backgroundColor: '#1e293b',
    padding: 15,
    borderRadius: 10,
  },
  healthItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  healthLabel: {
    color: '#64748b',
    fontSize: 14,
  },
  healthValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  resetButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 15,
    paddingVertical: 5,
    borderRadius: 5,
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyState: {
    backgroundColor: '#1e293b',
    padding: 30,
    borderRadius: 10,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 14,
  },
  logItem: {
    backgroundColor: '#1e293b',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  logType: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  logTime: {
    color: '#64748b',
    fontSize: 12,
  },
  logMessage: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 10,
  },
  logFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  logSeverity: {
    fontSize: 12,
    fontWeight: 'bold',
  },
});

export default MonitoringScreen;
