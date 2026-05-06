import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { auth } from '../config/firebase';
import axios from 'axios';

const HistoryScreen = ({ navigation }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch sensor logs from backend
  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      
      // Get Firebase ID token
      const token = await auth.currentUser.getIdToken();
      
      // Fetch logs from backend
      const response = await axios.get('http://YOUR_BACKEND_URL:3000/sensor-data', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      setLogs(response.data);
      setError(null);
    } catch (error) {
      console.log('Error fetching logs:', error);
      setError('Failed to fetch logs. Please check your connection.');
      
      // Fallback dummy data
      setLogs([
        {
          id: 1,
          gasLevel: 150,
          fireDetected: false,
          timestamp: new Date(Date.now() - 3600000).toISOString(),
        },
        {
          id: 2,
          gasLevel: 350,
          fireDetected: true,
          timestamp: new Date(Date.now() - 7200000).toISOString(),
        },
        {
          id: 3,
          gasLevel: 200,
          fireDetected: false,
          timestamp: new Date(Date.now() - 10800000).toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
  };

  const getStatusColor = (gasLevel, fireDetected) => {
    if (gasLevel > 300 || fireDetected) {
      return '#ef4444';
    }
    return '#10b981';
  };

  const getStatus = (gasLevel, fireDetected) => {
    if (gasLevel > 300 || fireDetected) {
      return 'DANGER';
    }
    return 'SAFE';
  };

  const renderLogItem = ({ item }) => (
    <View style={styles.logItem}>
      <View style={styles.logHeader}>
        <Text style={styles.logTime}>{formatDate(item.timestamp)}</Text>
        <Text 
          style={[
            styles.logStatus, 
            { color: getStatusColor(item.gasLevel, item.fireDetected) }
          ]}
        >
          {getStatus(item.gasLevel, item.fireDetected)}
        </Text>
      </View>
      
      <View style={styles.logDetails}>
        <View style={styles.logDetail}>
          <Text style={styles.detailLabel}>Gas Level:</Text>
          <Text style={styles.detailValue}>{item.gasLevel}</Text>
        </View>
        
        <View style={styles.logDetail}>
          <Text style={styles.detailLabel}>Fire:</Text>
          <Text style={[
            styles.detailValue,
            { color: item.fireDetected ? '#ef4444' : '#10b981' }
          ]}>
            {item.fireDetected ? 'YES' : 'NO'}
          </Text>
        </View>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Sensor History</Text>
        <View style={{ width: 50 }} />
      </View>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={fetchLogs} style={styles.retryButton}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={logs}
        renderItem={renderLogItem}
        keyExtractor={(item) => item.id.toString()}
        style={styles.list}
        showsVerticalScrollIndicator={false}
      />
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
  errorContainer: {
    backgroundColor: '#1e293b',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 20,
  },
  errorText: {
    color: '#ef4444',
    textAlign: 'center',
    marginBottom: 10,
  },
  retryButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 5,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  list: {
    flex: 1,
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
    marginBottom: 10,
  },
  logTime: {
    color: '#64748b',
    fontSize: 12,
  },
  logStatus: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  logDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  logDetail: {
    flex: 1,
  },
  detailLabel: {
    color: '#64748b',
    fontSize: 12,
    marginBottom: 2,
  },
  detailValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default HistoryScreen;
