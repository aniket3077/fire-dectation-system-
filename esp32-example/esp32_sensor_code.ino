#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <MQ2.h> // Gas sensor library
#include <DHT.h> // Temperature/Humidity sensor (optional)

// WiFi credentials
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Backend server URL
const char* serverUrl = "http://YOUR_BACKEND_URL:3000/iot-data";
const char* deviceKey = "your-secret-device-key";

// Sensor pins
const int gasSensorPin = 34; // Analog pin for MQ2 gas sensor
const int fireSensorPin = 35; // Digital pin for fire sensor
const int dhtPin = 4; // Digital pin for DHT11 (optional)

// Sensor objects
MQ2 mq2(gasSensorPin);
DHT dht(dhtPin, DHT11); // Optional temperature/humidity sensor

// Timing variables
unsigned long previousMillis = 0;
const long interval = 5000; // Send data every 5 seconds

void setup() {
  Serial.begin(115200);
  
  // Initialize sensors
  mq2.begin();
  dht.begin();
  
  // Set fire sensor pin as input
  pinMode(fireSensorPin, INPUT);
  
  // Connect to WiFi
  connectWiFi();
}

void loop() {
  unsigned long currentMillis = millis();
  
  if (currentMillis - previousMillis >= interval) {
    previousMillis = currentMillis;
    
    // Read sensor data
    int gasLevel = readGasLevel();
    bool fireDetected = readFireSensor();
    
    // Optional: Read temperature and humidity
    float temperature = dht.readTemperature();
    float humidity = dht.readHumidity();
    
    // Print sensor readings
    Serial.print("Gas Level: ");
    Serial.print(gasLevel);
    Serial.print(" | Fire Detected: ");
    Serial.print(fireDetected ? "YES" : "NO");
    Serial.print(" | Temperature: ");
    Serial.print(temperature);
    Serial.print("°C | Humidity: ");
    Serial.print(humidity);
    Serial.println("%");
    
    // Send data to backend
    sendSensorData(gasLevel, fireDetected);
  }
  
  // Check WiFi connection
  if (WiFi.status() != WL_CONNECTED) {
    connectWiFi();
  }
  
  delay(100);
}

int readGasLevel() {
  // Read gas sensor value (0-4095 for ESP32)
  int rawValue = analogRead(gasSensorPin);
  
  // Convert to percentage (0-100)
  int gasPercentage = map(rawValue, 0, 4095, 0, 100);
  
  // Or use MQ2 library for PPM calculation
  float ppm = mq2.readPPM();
  
  // Return calibrated value (adjust based on your sensor)
  return (int)ppm;
}

bool readFireSensor() {
  // Read fire sensor (digital)
  int fireValue = digitalRead(fireSensorPin);
  
  // Most fire sensors are LOW when fire is detected
  return fireValue == LOW;
}

void sendSensorData(int gasLevel, bool fireDetected) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    
    // Create JSON document
    DynamicJsonDocument doc(256);
    doc["gasLevel"] = gasLevel;
    doc["fireDetected"] = fireDetected;
    doc["deviceKey"] = deviceKey;
    
    // Optional: Add temperature and humidity
    float temperature = dht.readTemperature();
    float humidity = dht.readHumidity();
    if (!isnan(temperature) && !isnan(humidity)) {
      doc["temperature"] = temperature;
      doc["humidity"] = humidity;
    }
    
    String jsonString;
    serializeJson(doc, jsonString);
    
    // Send HTTP POST request
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    
    int httpResponseCode = http.POST(jsonString);
    
    if (httpResponseCode > 0) {
      Serial.print("HTTP Response code: ");
      Serial.println(httpResponseCode);
      
      String payload = http.getString();
      Serial.print("Response: ");
      Serial.println(payload);
    } else {
      Serial.print("Error on sending POST: ");
      Serial.println(httpResponseCode);
    }
    
    http.end();
  } else {
    Serial.println("WiFi Disconnected");
  }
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

// Optional: Add sensor calibration function
void calibrateGasSensor() {
  Serial.println("Calibrating gas sensor...");
  
  // Let sensor warm up
  delay(60000); // 1 minute warm-up
  
  // Calibrate in clean air
  mq2.calibrate();
  
  Serial.println("Gas sensor calibrated!");
}

// Optional: Add emergency alert function
void emergencyAlert() {
  Serial.println("EMERGENCY! Fire or gas detected!");
  
  // You can add local alerts here:
  // - Buzzer/LED
  // - Local display
  // - Sound alarm
  
  // Example: Blink built-in LED
  for (int i = 0; i < 10; i++) {
    digitalWrite(LED_BUILTIN, HIGH);
    delay(200);
    digitalWrite(LED_BUILTIN, LOW);
    delay(200);
  }
}
