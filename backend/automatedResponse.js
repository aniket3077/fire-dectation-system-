const admin = require('firebase-admin');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

class AutomatedResponseSystem {
  constructor() {
    this.emergencyContacts = [
      { name: 'Emergency Services', phone: '112', type: 'emergency' },
      { name: 'Fire Department', phone: '101', type: 'fire' },
      { name: 'Gas Emergency', phone: '1906', type: 'gas' }
    ];
    
    this.responseThresholds = {
      gasLevel: 2000, // Threshold for gas emergency
      flameValue: 1000, // Threshold for fire detection
      consecutiveReadings: 3, // Number of consecutive readings before activation
    };
    
    this.readingBuffer = [];
    this.maxBufferSize = 5;
  }

  // Process sensor data and trigger automated responses
  async processSensorData(sensorData) {
    try {
      // Add reading to buffer
      this.addReading(sensorData);
      
      // Check for emergency conditions
      const emergencyDetected = this.analyzeReadings();
      
      if (emergencyDetected) {
        await this.triggerEmergencyResponse(emergencyDetected);
      }
      
      // Update system status
      await this.updateSystemStatus(sensorData, emergencyDetected);
      
      return emergencyDetected;
    } catch (error) {
      console.error('Error in automated response system:', error);
      return null;
    }
  }

  // Add sensor reading to buffer
  addReading(sensorData) {
    this.readingBuffer.push({
      ...sensorData,
      timestamp: new Date()
    });
    
    // Keep buffer size manageable
    if (this.readingBuffer.length > this.maxBufferSize) {
      this.readingBuffer.shift();
    }
  }

  // Analyze readings to detect emergencies
  analyzeReadings() {
    if (this.readingBuffer.length < this.responseThresholds.consecutiveReadings) {
      return null;
    }
    
    const recentReadings = this.readingBuffer.slice(-this.responseThresholds.consecutiveReadings);
    
    // Check for fire detection
    const fireReadings = recentReadings.filter(reading => reading.fireDetected);
    if (fireReadings.length === this.responseThresholds.consecutiveReadings) {
      return {
        type: 'FIRE',
        severity: 'HIGH',
        readings: fireReadings,
        message: 'Fire detected by flame sensor'
      };
    }
    
    // Check for gas leak
    const gasReadings = recentReadings.filter(reading => 
      reading.gasValue > this.responseThresholds.gasLevel
    );
    if (gasReadings.length === this.responseThresholds.consecutiveReadings) {
      return {
        type: 'GAS',
        severity: 'HIGH',
        readings: gasReadings,
        message: 'Gas leak detected'
      };
    }
    
    // Check for elevated gas levels (warning)
    const elevatedGasReadings = recentReadings.filter(reading => 
      reading.gasValue > this.responseThresholds.gasLevel * 0.7
    );
    if (elevatedGasReadings.length === this.responseThresholds.consecutiveReadings) {
      return {
        type: 'GAS_WARNING',
        severity: 'MEDIUM',
        readings: elevatedGasReadings,
        message: 'Elevated gas levels detected'
      };
    }
    
    return null;
  }

  // Trigger emergency response
  async triggerEmergencyResponse(emergency) {
    console.log(`🚨 EMERGENCY RESPONSE ACTIVATED: ${emergency.type}`);
    
    // Log emergency to database
    await this.logEmergency(emergency);
    
    // Send notifications
    await this.sendEmergencyNotifications(emergency);
    
    // Trigger system responses
    await this.triggerSystemResponses(emergency);
    
    // Update Firebase with emergency status
    await this.updateFirebaseEmergency(emergency);
  }

  // Log emergency to database
  async logEmergency(emergency) {
    try {
      await prisma.emergencyLog.create({
        data: {
          type: emergency.type,
          severity: emergency.severity,
          message: emergency.message,
          sensorData: JSON.stringify(emergency.readings),
          timestamp: new Date(),
        }
      });
      
      console.log('Emergency logged to database');
    } catch (error) {
      console.error('Error logging emergency:', error);
    }
  }

  // Send emergency notifications
  async sendEmergencyNotifications(emergency) {
    try {
      // Send push notification to all registered users
      await this.sendPushNotification(emergency);
      
      // Send SMS to emergency contacts
      await this.sendEmergencySMS(emergency);
      
      // Send email alerts (if configured)
      await this.sendEmailAlert(emergency);
      
    } catch (error) {
      console.error('Error sending notifications:', error);
    }
  }

  // Send push notification via Firebase Cloud Messaging
  async sendPushNotification(emergency) {
    try {
      const message = {
        notification: {
          title: `🚨 ${emergency.type} EMERGENCY`,
          body: emergency.message,
        },
        data: {
          type: 'emergency',
          emergencyType: emergency.type,
          severity: emergency.severity,
          timestamp: new Date().toISOString(),
        },
        topic: 'fire_alert_users', // Subscribe users to this topic
        android: {
          priority: 'high',
          notification: {
            sound: 'emergency',
            vibrationPattern: [0, 500, 500, 500],
          }
        },
        apns: {
          payload: {
            aps: {
              sound: 'emergency',
              badge: 1,
              priority: 'high',
            }
          }
        }
      };

      await admin.messaging().send(message);
      console.log('Push notification sent successfully');
    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }

  // Send SMS to emergency contacts
  async sendEmergencySMS(emergency) {
    try {
      // This would require an SMS service like Twilio
      // For now, we'll log the action
      const message = `🚨 ${emergency.type} EMERGENCY: ${emergency.message}. Location: [Device Location]. Time: ${new Date().toLocaleString()}`;
      
      console.log('SMS would be sent to emergency contacts:', message);
      
      // Example with Twilio (uncomment and configure):
      // const twilio = require('twilio');
      // const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      
      // for (const contact of this.emergencyContacts) {
      //   await client.messages.create({
      //     body: message,
      //     from: process.env.TWILIO_PHONE_NUMBER,
      //     to: contact.phone
      //   });
      // }
      
    } catch (error) {
      console.error('Error sending SMS:', error);
    }
  }

  // Send email alerts
  async sendEmailAlert(emergency) {
    try {
      // This would require an email service like SendGrid or Nodemailer
      console.log('Email alert would be sent:', emergency.message);
      
      // Example with Nodemailer (uncomment and configure):
      // const nodemailer = require('nodemailer');
      // const transporter = nodemailer.createTransporter({
      //   service: 'gmail',
      //   auth: {
      //     user: process.env.EMAIL_USER,
      //     pass: process.env.EMAIL_PASS
      //   }
      // });
      
      // const mailOptions = {
      //   from: process.env.EMAIL_USER,
      //   to: 'admin@example.com',
      //   subject: `🚨 ${emergency.type} EMERGENCY`,
      //   text: emergency.message
      // };
      
      // await transporter.sendMail(mailOptions);
      
    } catch (error) {
      console.error('Error sending email:', error);
    }
  }

  // Trigger system responses
  async triggerSystemResponses(emergency) {
    try {
      // Activate all connected alarms
      await this.activateAllAlarms(emergency);
      
      // Trigger ventilation systems (if available)
      await this.triggerVentilation(emergency);
      
      // Notify building management systems
      await this.notifyBuildingSystems(emergency);
      
    } catch (error) {
      console.error('Error triggering system responses:', error);
    }
  }

  // Activate all connected alarms
  async activateAllAlarms(emergency) {
    try {
      // Update Firebase to trigger all connected devices
      await admin.database().ref('/systemCommands').set({
        action: 'ACTIVATE_ALARM',
        emergencyType: emergency.type,
        severity: emergency.severity,
        timestamp: new Date().toISOString(),
      });
      
      console.log('Alarm activation command sent to all devices');
    } catch (error) {
      console.error('Error activating alarms:', error);
    }
  }

  // Trigger ventilation systems
  async triggerVentilation(emergency) {
    if (emergency.type === 'GAS') {
      try {
        await admin.database().ref('/systemCommands').set({
          action: 'ACTIVATE_VENTILATION',
          emergencyType: emergency.type,
          timestamp: new Date().toISOString(),
        });
        
        console.log('Ventilation system activation command sent');
      } catch (error) {
        console.error('Error activating ventilation:', error);
      }
    }
  }

  // Notify building management systems
  async notifyBuildingSystems(emergency) {
    try {
      await admin.database().ref('/buildingManagement').set({
        emergency: {
          type: emergency.type,
          severity: emergency.severity,
          message: emergency.message,
          timestamp: new Date().toISOString(),
        }
      });
      
      console.log('Building management system notified');
    } catch (error) {
      console.error('Error notifying building systems:', error);
    }
  }

  // Update Firebase with emergency status
  async updateFirebaseEmergency(emergency) {
    try {
      await admin.database().ref('/emergencyStatus').set({
        active: true,
        type: emergency.type,
        severity: emergency.severity,
        message: emergency.message,
        timestamp: new Date().toISOString(),
        readings: emergency.readings,
      });
      
      console.log('Firebase emergency status updated');
    } catch (error) {
      console.error('Error updating Firebase emergency:', error);
    }
  }

  // Update system status
  async updateSystemStatus(sensorData, emergency) {
    try {
      const status = {
        deviceId: sensorData.deviceId,
        fireDetected: sensorData.fireDetected,
        gasDetected: sensorData.gasDetected,
        alarmActive: emergency !== null,
        temperature: sensorData.temperature,
        humidity: sensorData.humidity,
        timestamp: new Date().toISOString(),
        emergency: emergency || null,
      };
      
      await admin.database().ref('/systemStatus').set(status);
      
    } catch (error) {
      console.error('Error updating system status:', error);
    }
  }

  // Get system health status
  async getSystemHealth() {
    try {
      const recentLogs = await prisma.sensorLog.findMany({
        orderBy: { timestamp: 'desc' },
        take: 10,
      });
      
      const emergencyLogs = await prisma.emergencyLog.findMany({
        orderBy: { timestamp: 'desc' },
        take: 5,
      });
      
      return {
        sensorStatus: recentLogs.length > 0 ? 'ACTIVE' : 'INACTIVE',
        lastReading: recentLogs[0]?.timestamp || null,
        emergencyCount: emergencyLogs.length,
        systemStatus: 'OPERATIONAL',
      };
    } catch (error) {
      console.error('Error getting system health:', error);
      return null;
    }
  }

  // Reset emergency state
  async resetEmergencyState() {
    try {
      await admin.database().ref('/emergencyStatus').set({
        active: false,
        type: null,
        severity: null,
        message: null,
        timestamp: new Date().toISOString(),
      });
      
      await admin.database().ref('/systemCommands').set({
        action: 'DEACTIVATE_ALARM',
        timestamp: new Date().toISOString(),
      });
      
      this.readingBuffer = [];
      
      console.log('Emergency state reset');
    } catch (error) {
      console.error('Error resetting emergency state:', error);
    }
  }
}

module.exports = AutomatedResponseSystem;
