# 🔥 Smart Fire & Gas Alert System

A full-stack IoT mobile application for real-time fire and gas detection with emergency alert features.

## Tech Stack

### Frontend
- **React Native** with Expo
- **Firebase Authentication** & Realtime Database
- **Expo Location** & SMS APIs

### Backend
- **Node.js** + Express
- **Prisma ORM** with PostgreSQL
- **Firebase Admin SDK**

## Features

✅ **Authentication**
- Email/Password login & registration
- Session persistence
- User dashboard with email display

✅ **Real-time Dashboard**
- Dark UI theme (#0f172a)
- Live sensor data (gas level, fire detection)
- Safety status indicator (SAFE/DANGER)
- Progress bar for gas levels

✅ **SOS Emergency System**
- 5-second countdown on danger detection
- Automatic emergency dial (tel:112)
- SMS alert with location data
- Cancel option during countdown

✅ **Location Services**
- GPS location integration
- Location appended to emergency SMS

✅ **IoT Integration**
- ESP32 compatible endpoint
- Device authentication
- Real-time data storage

✅ **Sensor History**
- Historical sensor logs
- Timestamp tracking
- Filter by safety status

## Project Structure

```
smart-fire-gas-alert/
├── frontend/                 # React Native Expo app
│   ├── App.js               # Main app component
│   ├── package.json         # Dependencies
│   └── src/
│       ├── config/
│       │   └── firebase.js   # Firebase config
│       └── screens/
│           ├── LoginScreen.js
│           ├── RegisterScreen.js
│           ├── DashboardScreen.js
│           └── HistoryScreen.js
├── backend/                  # Node.js API server
│   ├── server.js            # Express server
│   ├── package.json         # Dependencies
│   ├── .env.example         # Environment variables
│   └── prisma/
│       └── schema.prisma    # Database schema
└── README.md
```

## Setup Instructions

### 1. Firebase Setup

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Authentication (Email/Password)
3. Enable Realtime Database
4. Download service account key for Admin SDK
5. Update Firebase config in `frontend/src/config/firebase.js`

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Update .env with your Firebase credentials and database URL
npm run prisma:migrate
npm run prisma:generate
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
npm install
# Update Firebase config in src/config/firebase.js
npx expo start
```

### 4. Database Setup

1. Install PostgreSQL
2. Create database: `smart_fire_gas_db`
3. Update `DATABASE_URL` in backend `.env`
4. Run migrations: `npm run prisma:migrate`

## API Endpoints

### Authentication Protected
- `GET /health` - Health check
- `POST /sensor-data` - Store sensor readings
- `GET /sensor-data` - Fetch sensor history
- `DELETE /sensor-data/:id` - Delete sensor log

### IoT Device
- `POST /iot-data` - Accept ESP32 sensor data

## Firebase Realtime Database Structure

```json
{
  "sensorData": {
    "gasLevel": 250,
    "fireDetected": false,
    "timestamp": "2024-01-01T12:00:00Z"
  }
}
```

## ESP32 Integration

Send POST request to `/iot-data`:

```json
{
  "gasLevel": 350,
  "fireDetected": true,
  "deviceKey": "your-secret-device-key"
}
```

## Environment Variables

### Backend (.env)
```
DATABASE_URL="postgresql://username:password@localhost:5432/smart_fire_gas_db"
FIREBASE_PROJECT_ID="your-project-id"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com"
PORT=3000
```

### Frontend (firebase.js)
```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

## Safety Logic

- **DANGER**: Gas level > 300 OR fire detected
- **SAFE**: Gas level ≤ 300 AND no fire detected
- **SOS Activation**: Only available when DANGER status

## Emergency Actions

1. **5-second countdown** with cancel option
2. **Automatic dial**: `tel:112`
3. **SMS alert**: "Emergency! Fire or gas detected. Location: lat, lng"

## Development

```bash
# Backend development
cd backend && npm run dev

# Frontend development
cd frontend && npx expo start

# Database management
npm run prisma:studio
```

## Production Deployment

1. Deploy backend to cloud service (Heroku, AWS, etc.)
2. Set environment variables
3. Build and deploy React Native app
4. Configure production Firebase settings

## Security Features

- Firebase ID token verification
- Device key authentication for IoT
- User data isolation
- Environment variable protection

## License

MIT License - Feel free to use for educational and commercial purposes.
