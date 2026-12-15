# MediAssist – Emergency Healthcare Navigator

MediAssist is a full-stack emergency healthcare navigator web application designed to help users quickly access essential medical services in urgent situations. Users can locate nearby pharmacies on interactive maps, place and track medicine orders, request emergency ambulances with live status updates, consult an AI-powered first-aid assistant, and discover/register for community health camps.

> **Database Architecture Note**: **MongoDB with Mongoose** is the **sole database** powering MediAssist. All persistent application records—users, pharmacies, medicine orders, ambulance requests, health camps, camp registrations, and reference hospital facilities—are stored exclusively in MongoDB. No SQL or alternative databases are used.

---

## 🚀 Key Features

* **📍 Pharmacy Locator**: Discover nearby pharmacies and medical stores with interactive map navigation, address details, phone contacts, and live medicine inventory.
* **💊 Medicine Orders**: Browse essential medications, place orders, and track fulfillment status in real time with automatic stock decrementing.
* **🚑 Ambulance Request & Live Tracking**: Request emergency medical transport with pickup and destination points. Follow ambulance status (`requested`, `dispatched`, `arrived`, `completed`) and driver coordinates in real time via Socket.io while persisting all status and location data in MongoDB.
* **🤖 First-Aid AI Chatbot**: Instant, interactive emergency first-aid guidance for urgent scenarios (burns, CPR, bleeding, choking, fractures) powered by Google Gemini API.
* **🏥 Community Health Camps**:
  * **Patients**: Browse camps, inspect detailed agendas and locations, register/RSVP, and view personal registrations.
  * **Organizers**: Create new health camps, edit camp details, view attendee registrations, or cancel/delete camps.
* **🔐 Secure Authentication**: JWT authentication with role-based authorization (`patient` and `organizer`) and password hashing using bcrypt.

---

## 🛠️ Technology Stack

| Layer | Technologies | Role |
| :--- | :--- | :--- |
| **Frontend** | React.js (v19), Vite, Tailwind CSS, Lucide Icons | Responsive user interface |
| **Backend** | Node.js, Express.js | REST API & routing |
| **Database** | **MongoDB & Mongoose** (Sole Database) | Persistent storage for all entities |
| **Real-Time Updates** | Socket.io | Live bidirectional events for ambulances & orders |
| **Maps & Geolocation** | Leaflet, OpenStreetMap, Overpass API, OSRM, Browser Geolocation | Interactive maps, nearby healthcare discovery, GPS and road routes |
| **AI Assistant** | Groq API | First-aid medical guidance |

---

## 🗄️ MongoDB Database Architecture (Mongoose Models)

All persistent application data is modeled with Mongoose schemas:

1. **`User`** (`server/models/User.js`):
   * `name`: String
   * `email`: String (unique)
   * `passwordHash`: String (hashed with bcrypt)
   * `role`: `'patient'` | `'organizer'` | `'admin'`
   * `phone`: String
   * `bloodGroup`: String
   * `addresses`: Array of saved addresses
   * `emergencyContacts`: Array of contact details
   * `createdAt`: Date

2. **`Pharmacy`** (`server/models/Pharmacy.js`):
   * `name`: String
   * `address`: String
   * `phone` / `contact`: String
   * `latitude`: Number
   * `longitude`: Number
   * `location`: GeoJSON Point with `2dsphere` index for nearby queries
   * `medicines` / `inventory`: Array of `{ name, price, stock }`
   * `rating`: Number

3. **`Order`** (`server/models/Order.js`):
   * `user`: ObjectId reference to `User`
   * `pharmacy`: ObjectId reference to `Pharmacy`
   * `pharmacyName`: String
   * `items` / `medicines`: Array of `{ name, price, quantity }`
   * `totalAmount`: Number
   * `deliveryAddress`: String
   * `status` / `orderStatus`: `'placed'` | `'confirmed'` | `'out_for_delivery'` | `'delivered'` | `'cancelled'`
   * `createdAt` and `updatedAt` (timestamps)

4. **`Ambulance`** (`server/models/Ambulance.js` / alias `AmbulanceRequest.js`):
   * `user`: ObjectId reference to `User`
   * `pickupLocation`: String
   * `destination`: String
   * `ambulanceStatus` / `status`: `'requested'` | `'dispatched'` | `'arrived'` | `'completed'` | `'cancelled'`
   * `driver` / `assignedDriver`: `{ name, phone, vehicleNo, location: { latitude, longitude } }`
   * `latitude`: Number
   * `longitude`: Number
   * `location`: GeoJSON Point with `2dsphere` index
   * `emergencyType`: String
   * `severity`: `'mild'` | `'moderate'` | `'severe'` | `'critical'`
   * `contactNumber`: String
   * `createdAt` and `updatedAt` (timestamps)

5. **`HealthCamp`** (`server/models/HealthCamp.js` / alias `Camp.js`):
   * `organizer`: ObjectId reference to `User`
   * `organizerName`: String
   * `title`: String
   * `description`: String
   * `category`: String
   * `date`: String
   * `time`: String
   * `dateTime`: String
   * `location`: GeoJSON Point with `2dsphere` index
   * `address`: String
   * `latitude`: Number
   * `longitude`: Number
   * `capacity`: Number
   * `registrationDetails`: `{ requirements, fee, contactEmail, contactPhone }`
   * `interestedUsers`: Array of ObjectId references to `User`
   * `createdAt` and `updatedAt` (timestamps)

6. **`CampRegistration`** (`server/models/CampRegistration.js`):
   * `camp`: ObjectId reference to `HealthCamp`
   * `user`: ObjectId reference to `User`
   * `registrationStatus`: `'registered'` | `'confirmed'` | `'cancelled'` | `'attended'`
   * `registeredAt`: Date
   * `notes`: String

7. **`Hospital`** (`server/models/Hospital.js`):
   * Emergency facility records persisted in MongoDB with `2dsphere` coordinates and specialties.

---

## 📂 Project Structure

```text
MediAssist/
├── server/                    # Node.js + Express Backend
│   ├── config/
│   │   └── db.js              # Mongoose MongoDB connection
│   ├── middleware/
│   │   └── auth.js            # JWT auth & role verification
│   ├── models/                # Mongoose Models (sole database layer)
│   │   ├── User.js
│   │   ├── Pharmacy.js
│   │   ├── Order.js
│   │   ├── Ambulance.js       (& AmbulanceRequest.js alias)
│   │   ├── HealthCamp.js      (& Camp.js alias)
│   │   ├── CampRegistration.js
│   │   └── Hospital.js
│   ├── routes/                # REST API routes
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── pharmacies.js
│   │   ├── orders.js
│   │   ├── ambulance.js
│   │   ├── camps.js
│   │   └── assistant.js
│   ├── seed.js                # Auto-seed MongoDB with initial data
│   ├── server.js              # Express app & Socket.io server
│   ├── .env.example           # Environment variable template
│   └── package.json           
│
└── client/                    # React + Vite Frontend
    ├── src/
    │   ├── components/        # MapContainer, LocationPicker, StatusBadge, Navbar
    │   ├── context/           # AuthContext & API state
    │   ├── pages/             # Dashboard, Locator, Orders, Ambulance, FirstAid, Camps
    │   ├── App.jsx            # Routing & application layout
    │   └── index.css          # Tailwind CSS styling
    ├── tailwind.config.js
    └── package.json
```

---

## 💻 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- **MongoDB**: Either a local MongoDB instance OR a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cloud cluster.

---

### 2. MongoDB Setup Instructions

#### Option A: MongoDB Atlas (Cloud Cluster - Recommended)
1. Sign up or log into [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a free shared cluster (`M0 Sandbox`).
3. Under **Security > Database Access**, create a database user with read and write privileges (save the username and password).
4. Under **Security > Network Access**, add your current IP address (or `0.0.0.0/0` for development).
5. In **Clusters > Connect > Drivers**, copy your connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster-url>/mediassist?retryWrites=true&w=majority
   ```
6. Paste this URI into `server/.env` as `MONGODB_URI`.

#### Option B: Local MongoDB
1. Ensure the local MongoDB service is running:
   ```bash
   # On macOS via Homebrew:
   brew services start mongodb-community
   ```
2. Verify local connectivity:
   ```bash
   mongosh --eval "db.adminCommand('ping')"
   ```
3. Set your connection string in `server/.env`:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/mediassist
   ```

---

### 3. Backend Setup

1. Navigate to the `server` directory and copy the environment template:
   ```bash
   cd server
   cp .env.example .env
   ```
2. Configure `server/.env`:
   ```env
   PORT=5001
   MONGODB_URI=mongodb://127.0.0.1:27017/mediassist
   JWT_SECRET=your_jwt_secret_key
   GEMINI_API_KEY=your_optional_gemini_key
   ```
3. Install dependencies and start the backend:
   ```bash
   npm install
   npm run dev
   ```
   *The backend starts on `http://localhost:5001`. On first start, it automatically connects to MongoDB and initializes seed data.*

---

### 4. Frontend Setup

In a separate terminal:
```bash
cd client
npm install
npm run dev
```
*Open [http://localhost:5173](http://localhost:5173) in your browser.*

---

## 🧪 Demo & Testing

- **Demo Accounts Pre-Seeded in MongoDB**:
  - **Camp Organizer**: `organizer@mediassist.org` / Password: `organizer123`
  - **Patient**: `patient@mediassist.org` / Password: `patient123`
- **Real-Time Ambulance Tracking**:
  - Request an ambulance from the **Emergency Ambulance** portal.
  - Watch live driver dispatch progression and real-time Socket.io updates synced to MongoDB.
- **Health Camp Hosting & Registrations**:
  - Log in with the organizer account to create, edit, or delete health camps and review patient attendee registrations.
  - Log in as a patient to browse camps, RSVP, and view your registered camps under your profile.


## 🗺️ Open Mapping & Routing (No Google Cloud Billing)

MediAssist uses an open mapping stack and does not require a Google Maps API key:

* **Leaflet** renders the interactive map in the React client.
* **OpenStreetMap** provides the base map tiles and community-maintained map data.
* **Overpass API** discovers nearby hospitals, clinics, doctors and pharmacies from OpenStreetMap.
* **OSRM** calculates driving routes and returns road distance and estimated duration.
* **Browser Geolocation API** reads the user's location after permission is granted.

Backend endpoints:

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/locations/nearby?latitude=...&longitude=...&radius=5000&category=medical` | Nearby medical facilities from OpenStreetMap |
| `GET /api/locations/nearby?latitude=...&longitude=...&radius=5000&category=pharmacy` | Nearby pharmacies from OpenStreetMap |
| `GET /api/locations/route?startLat=...&startLon=...&endLat=...&endLon=...` | Driving route via OSRM |

The application keeps its existing MongoDB pharmacy inventory and ordering flow. OpenStreetMap pharmacy listings are shown separately as discovery-only listings because OSM does not provide MediAssist inventory or order availability.

**Public-service limits:** the public OSM tile server, Overpass instances and OSRM demo server are shared community infrastructure, not unlimited production APIs or uptime-guaranteed services. The backend caches nearby Overpass searches for five minutes and caps search radius at 20 km. For high-volume production use, follow each provider's policy and consider hosting or contracting a suitable service. Always retain OpenStreetMap attribution.
