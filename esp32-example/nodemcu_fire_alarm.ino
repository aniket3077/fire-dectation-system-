#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>
#include <FirebaseESP8266.h>
#include <DHT.h> // Optional temperature/humidity sensor

// WiFi credentials
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Firebase configuration
#define FIREBASE_HOST "YOUR_PROJECT_ID-default-rtdb.firebaseio.com"
#define FIREBASE_AUTH "YOUR_DATABASE_SECRET"

// Backend server URL
const char* serverUrl = "http://YOUR_BACKEND_URL:3000/iot-data";
const char* deviceKey = "your-secret-device-key";

// Sensor pins (NodeMCU ESP8266)
const int flameSensorPin = A0;   // Analog pin A0 for flame sensor
const int gasSensorPin = D1;     // Digital pin D1 for gas sensor (or use A0 if analog)
const int buzzerPin = D2;        // Digital pin D2 for buzzer/alarm
const int ledPin = D3;           // Digital pin D3 for status LED
const int dhtPin = D4;           // Digital pin D4 for DHT11 (optional)

// Sensor objects
DHT dht(dhtPin, DHT11);
FirebaseData firebaseData;
FirebaseJson json;

// Timing variables
unsigned long previousMillis = 0;
const long interval = 2000; // Send data every 2 seconds for real-time monitoring
unsigned long alarmStartTime = 0;
const long alarmDuration = 10000; // 10 seconds alarm duration

// Status variables
bool fireDetected = false;
bool gasDetected = false;
bool alarmActive = false;
int flameValue = 0;
int gasValue = 0;
float temperature = 0;
float humidity = 0;

void setup() {
  Serial.begin(115200);
  
  // Initialize pins
  pinMode(buzzerPin, OUTPUT);
  pinMode(ledPin, OUTPUT);
  pinMode(flameSensorPin, INPUT);
  pinMode(gasSensorPin, INPUT);
  
  // Initialize sensors
  dht.begin();
  
  // Initial pin states
  digitalWrite(buzzerPin, LOW);
  digitalWrite(ledPin, LOW);
  
  // Connect to WiFi
  connectWiFi();
  
  // Connect to Firebase
  Firebase.begin(FIREBASE_HOST, FIREBASE_AUTH);
  Firebase.reconnectWiFi(true);
  
  // Set up Firebase stream for real-time monitoring
  if (!Firebase.beginStream(firebaseData, "/fireAlarmStatus")) {
    Serial.println("Could not begin stream");
    Serial.println("REASON: " + firebaseData.errorReason());
  }
  
  Serial.println("NodeMCU Fire Alarm System Initialized");
  Serial.println("Monitoring for fire and gas...");
}

void loop() {
  unsigned long currentMillis = millis();
  
  // Read sensors every interval
  if (currentMillis - previousMillis >= interval) {
    previousMillis = currentMillis;
    
    // Read sensor data
    readSensors();
    
    // Process sensor data and detect threats
    processSensorData();
    
    // Send data to Firebase (real-time)
    sendToFirebase();
    
    // Send data to backend server
    sendToBackend();
    
    // Print status
    printSystemStatus();
  }
  
  // Handle alarm system
  handleAlarmSystem();
  
  // Check WiFi connection
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  
  // Handle Firebase stream
  handleFirebaseStream();
  
  delay(100);
}

void readSensors() {
  // Read flame sensor (0-1024 for ESP8266, lower values = flame detected)
  flameValue = analogRead(flameSensorPin);
  
  // Read gas sensor (0-1024 for ESP8266, higher values = more gas)
  gasValue = analogRead(gasSensorPin);
  
  // Optional: Read temperature and humidity
  temperature = dht.readTemperature();
  humidity = dht.readHumidity();
  
  // Check if readings are valid
  if (isnan(temperature)) temperature = 0;
  if (isnan(humidity)) humidity = 0;
}

void processSensorData() {
  // Flame detection threshold (adjust based on your sensor)
  // Typical flame sensor: < 500 = flame detected for ESP8266
  bool newFireDetected = flameValue < 500;
  
  // Gas detection threshold (adjust based on your sensor)
  // Typical gas sensor: > 600 = gas detected for ESP8266
  bool newGasDetected = gasValue > 600;
  
  // Update status if changed
  if (newFireDetected != fireDetected || newGasDetected != gasDetected) {
    fireDetected = newFireDetected;
    gasDetected = newGasDetected;
    
    if (fireDetected || gasDetected) {
      activateAlarm();
    } else {
      deactivateAlarm();
    }
  }
}

void activateAlarm() {
  if (!alarmActive) {
    alarmActive = true;
    alarmStartTime = millis();
    Serial.println("ALARM ACTIVATED! Fire or gas detected!");
    
    // Send immediate emergency notification
    sendEmergencyNotification();
  }
}

void deactivateAlarm() {
  if (alarmActive) {
    alarmActive = false;
    Serial.println("Alarm deactivated - Safe now");
  }
}

void handleAlarmSystem() {
  if (alarmActive) {
    unsigned long currentAlarmTime = millis();
    
    // Keep alarm active for specified duration
    if (currentAlarmTime - alarmStartTime < alarmDuration) {
      // Activate buzzer and LED
      digitalWrite(buzzerPin, HIGH);
      digitalWrite(ledPin, HIGH);
      
      // Create pulsing alarm sound (compatible with NodeMCU)
      tone(buzzerPin, 1000, 500); // 1000Hz tone for 500ms
      delay(600);
      tone(buzzerPin, 1500, 500); // 1500Hz tone for 500ms
      delay(600);
    } else {
      // Auto-deactivate alarm after duration
      deactivateAlarm();
      digitalWrite(buzzerPin, LOW);
      digitalWrite(ledPin, LOW);
      noTone(buzzerPin);
    }
  } else {
    digitalWrite(buzzerPin, LOW);
    digitalWrite(ledPin, LOW);
    noTone(buzzerPin);
  }
}

void sendToFirebase() {
  // Create JSON object for Firebase
  FirebaseJson data;
  
  data.set("flameValue", flameValue);
  data.set("gasValue", gasValue);
  data.set("fireDetected", fireDetected);
  data.set("gasDetected", gasDetected);
  data.set("temperature", temperature);
  data.set("humidity", humidity);
  data.set("timestamp", millis());
  data.set("deviceStatus", alarmActive ? "ALARM" : "SAFE");
  data.set("deviceId", "NODEMCU_FIRE_ALARM_01");
  
  // Update Firebase Realtime Database
  if (Firebase.setJSON(firebaseData, "/sensorData", data)) {
    // Success
  } else {
    Serial.println("Firebase update failed: " + firebaseData.errorReason());
  }
  
  // Update alarm status
  FirebaseJson alarmData;
  alarmData.set("active", alarmActive);
  alarmData.set("fireDetected", fireDetected);
  alarmData.set("gasDetected", gasDetected);
  alarmData.set("lastTriggered", alarmStartTime);
  
  Firebase.setJSON(firebaseData, "/fireAlarmStatus", alarmData);
}

void sendToBackend() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    
    // Create JSON document
    DynamicJsonDocument doc(512);
    doc["flameValue"] = flameValue;
    doc["gasValue"] = gasValue;
    doc["fireDetected"] = fireDetected;
    doc["gasDetected"] = gasDetected;
    doc["temperature"] = temperature;
    doc["humidity"] = humidity;
    doc["deviceKey"] = deviceKey;
    doc["deviceId"] = "NODEMCU_FIRE_ALARM_01";
    doc["alarmActive"] = alarmActive;
    
    String jsonString;
    serializeJson(doc, jsonString);
    
    // Send HTTP POST request
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    
    int httpResponseCode = http.POST(jsonString);
    
    if (httpResponseCode > 0) {
      Serial.print("Backend Response: ");
      Serial.println(httpResponseCode);
    } else {
      Serial.print("Backend Error: ");
      Serial.println(httpResponseCode);
    }
    
    http.end();
  }
}

void sendEmergencyNotification() {
  // Send immediate emergency notification to Firebase
  FirebaseJson emergencyData;
  emergencyData.set("type", "EMERGENCY");
  emergencyData.set("message", fireDetected ? "FIRE DETECTED!" : "GAS LEAK DETECTED!");
  emergencyData.set("fireDetected", fireDetected);
  emergencyData.set("gasDetected", gasDetected);
  emergencyData.set("timestamp", millis());
  emergencyData.set("deviceId", "NODEMCU_FIRE_ALARM_01");
  
  Firebase.setJSON(firebaseData, "/emergencyAlert", emergencyData);
  
  // Trigger push notification (handled by mobile app)
  Firebase.setBool(firebaseData, "/triggerNotification", true);
  delay(100);
  Firebase.setBool(firebaseData, "/triggerNotification", false);
}

void printSystemStatus() {
  Serial.println("=== NODEMCU FIRE ALARM SYSTEM STATUS ===");
  Serial.print("Flame Value: ");
  Serial.print(flameValue);
  Serial.print(" | Fire Detected: ");
  Serial.println(fireDetected ? "YES" : "NO");
  
  Serial.print("Gas Value: ");
  Serial.print(gasValue);
  Serial.print(" | Gas Detected: ");
  Serial.println(gasDetected ? "YES" : "NO");
  
  Serial.print("Temperature: ");
  Serial.print(temperature);
  Serial.print("°C | Humidity: ");
  Serial.print(humidity);
  Serial.println("%");
  
  Serial.print("System Status: ");
  Serial.println(alarmActive ? "ALARM ACTIVE" : "SAFE");
  Serial.println("=====================================");
}

void connectWiFi() {
  Serial.println("Connecting to WiFi...");
  
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nFailed to connect to WiFi");
  }
}

void handleFirebaseStream() {
  if (!Firebase.readStream(firebaseData)) {
    Serial.println("Stream read error: " + firebaseData.errorReason());
  }
  
  if (firebaseData.streamTimeout()) {
    Serial.println("Stream timeout, resuming...");
  }
  
  if (firebaseData.streamAvailable()) {
    // Handle incoming commands from mobile app
    if (firebaseData.dataType() == "json") {
      FirebaseJson receivedJson;
      receivedJson.setJsonData(firebaseData.jsonString());
      
      // Check for manual alarm control
      bool manualAlarm = false;
      if (receivedJson.get(manualAlarm, "manualAlarm")) {
        if (manualAlarm && !alarmActive) {
          activateAlarm();
        } else if (!manualAlarm && alarmActive) {
          deactivateAlarm();
        }
      }
    }
  }
}

// System reset function
void resetSystem() {
  Serial.println("Resetting system...");
  deactivateAlarm();
  delay(1000);
  ESP.restart();
}
