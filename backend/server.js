const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const admin = require('firebase-admin');
const AutomatedResponseSystem = require('./automatedResponse');
require('dotenv').config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Prisma
const prisma = new PrismaClient();

// Initialize automated response system
const automatedResponse = new AutomatedResponseSystem();

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin SDK
const serviceAccount = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  clientId: process.env.FIREBASE_CLIENT_ID,
  authUri: process.env.FIREBASE_AUTH_URI,
  tokenUri: process.env.FIREBASE_TOKEN_URI,
};

try {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  console.log('Firebase Admin SDK initialized successfully');
} catch (error) {
  console.log('Firebase Admin SDK already initialized or error:', error.message);
}

// Middleware to verify Firebase ID token
const verifyFirebaseToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.log('Token verification error:', error);
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Middleware to get or create user in database
const getOrCreateUser = async (firebaseUser) => {
  let user = await prisma.user.findUnique({
    where: { email: firebaseUser.email },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: firebaseUser.email,
      },
    });
  }

  return user;
};

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// POST /sensor-data - Store sensor data
app.post('/sensor-data', verifyFirebaseToken, async (req, res) => {
  try {
    const { gasLevel, fireDetected } = req.body;

    if (typeof gasLevel !== 'number' || typeof fireDetected !== 'boolean') {
      return res.status(400).json({ 
        error: 'Invalid data. gasLevel must be number, fireDetected must be boolean' 
      });
    }

    // Get or create user
    const user = await getOrCreateUser(req.user);

    // Store sensor data
    const sensorLog = await prisma.sensorLog.create({
      data: {
        gasLevel,
        fireDetected,
        userId: user.id,
      },
    });

    res.status(201).json({
      message: 'Sensor data stored successfully',
      data: sensorLog,
    });
  } catch (error) {
    console.log('Error storing sensor data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /sensor-data - Fetch sensor logs
app.get('/sensor-data', verifyFirebaseToken, async (req, res) => {
  try {
    // Get user
    const user = await getOrCreateUser(req.user);

    // Fetch sensor logs
    const sensorLogs = await prisma.sensorLog.findMany({
      where: { userId: user.id },
      orderBy: { timestamp: 'desc' },
      take: 50, // Limit to last 50 records
    });

    res.json({
      message: 'Sensor logs fetched successfully',
      data: sensorLogs,
    });
  } catch (error) {
    console.log('Error fetching sensor data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /iot-data - Accept data from ESP32/IoT devices
app.post('/iot-data', async (req, res) => {
  try {
    const { 
      gasLevel, 
      fireDetected, 
      flameValue,
      temperature,
      humidity,
      alarmActive,
      deviceId,
      deviceKey 
    } = req.body;

    // Simple device authentication (you should implement proper device auth)
    const VALID_DEVICE_KEY = 'your-secret-device-key';
    
    if (deviceKey !== VALID_DEVICE_KEY) {
      return res.status(401).json({ error: 'Invalid device key' });
    }

    if (typeof gasLevel !== 'number' || typeof fireDetected !== 'boolean') {
      return res.status(400).json({ 
        error: 'Invalid data. gasLevel must be number, fireDetected must be boolean' 
      });
    }

    // For IoT data, we might not have a user context
    // You can either:
    // 1. Store without user association (modify schema)
    // 2. Have a default system user
    // 3. Require device registration

    // For now, let's create a system user or use existing
    let systemUser = await prisma.user.findUnique({
      where: { email: 'system@iot-device.com' },
    });

    if (!systemUser) {
      systemUser = await prisma.user.create({
        data: {
          email: 'system@iot-device.com',
        },
      });
    }

    // Store enhanced sensor data
    const sensorLog = await prisma.sensorLog.create({
      data: {
        gasLevel,
        fireDetected,
        flameValue: flameValue || 0,
        temperature: temperature || 0,
        humidity: humidity || 0,
        alarmActive: alarmActive || false,
        deviceId: deviceId || 'UNKNOWN',
        userId: systemUser.id,
      },
    });

    // Process data through automated response system
    const sensorData = {
      gasLevel,
      fireDetected,
      flameValue: flameValue || 0,
      temperature: temperature || 0,
      humidity: humidity || 0,
      alarmActive: alarmActive || false,
      deviceId: deviceId || 'UNKNOWN',
    };

    const emergencyDetected = await automatedResponse.processSensorData(sensorData);

    // Update Firebase Realtime Database for real-time updates
    await admin.database().ref('sensorData').set({
      gasValue: gasLevel,
      fireDetected,
      flameValue: flameValue || 0,
      temperature: temperature || 0,
      humidity: humidity || 0,
      alarmActive: alarmActive || false,
      deviceId: deviceId || 'UNKNOWN',
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({
      message: 'IoT data stored successfully',
      data: sensorLog,
      emergencyDetected: emergencyDetected,
    });
  } catch (error) {
    console.log('Error storing IoT data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /users - Get all users (admin only)
app.get('/users', verifyFirebaseToken, async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        sensorLogs: {
          orderBy: { timestamp: 'desc' },
          take: 5,
        },
      },
    });

    res.json({
      message: 'Users fetched successfully',
      data: users,
    });
  } catch (error) {
    console.log('Error fetching users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /sensor-data/:id - Delete sensor log
app.delete('/sensor-data/:id', verifyFirebaseToken, async (req, res) => {
  try {
    const { id } = req.params;

    // Get user
    const user = await getOrCreateUser(req.user);

    // Find and delete sensor log (only if it belongs to the user)
    const sensorLog = await prisma.sensorLog.findFirst({
      where: { id, userId: user.id },
    });

    if (!sensorLog) {
      return res.status(404).json({ error: 'Sensor log not found' });
    }

    await prisma.sensorLog.delete({
      where: { id },
    });

    res.json({
      message: 'Sensor log deleted successfully',
    });
  } catch (error) {
    console.log('Error deleting sensor data:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /emergency-logs - Get emergency logs
app.get('/emergency-logs', verifyFirebaseToken, async (req, res) => {
  try {
    const emergencyLogs = await prisma.emergencyLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 50,
    });

    res.json({
      message: 'Emergency logs fetched successfully',
      data: emergencyLogs,
    });
  } catch (error) {
    console.log('Error fetching emergency logs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /reset-emergency - Reset emergency state
app.post('/reset-emergency', verifyFirebaseToken, async (req, res) => {
  try {
    await automatedResponse.resetEmergencyState();
    
    res.json({
      message: 'Emergency state reset successfully',
    });
  } catch (error) {
    console.log('Error resetting emergency state:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /system-health - Get system health status
app.get('/system-health', verifyFirebaseToken, async (req, res) => {
  try {
    const health = await automatedResponse.getSystemHealth();
    
    res.json({
      message: 'System health fetched successfully',
      data: health,
    });
  } catch (error) {
    console.log('Error fetching system health:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.log('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});
