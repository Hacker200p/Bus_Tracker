# Real-Time Bus Tracking System

A full-stack real-time bus tracking application built with Node.js, React, PostgreSQL, Redis, and WebSockets. This system provides live bus tracking, route visualization, and ETA calculations with a modern web interface.

## 🚀 Features

- **Real-time Bus Tracking**: Live bus positions updated every 5 seconds
- **Interactive Map**: Built with Leaflet.js showing buses, stops, and routes
- **ETA Calculations**: Real-time arrival time estimates for each stop
- **WebSocket Support**: Live updates without page refresh
- **PWA Ready**: Progressive Web App capabilities
- **Responsive Design**: Works on desktop and mobile devices
- **Docker Support**: Easy deployment with Docker Compose

## 📋 Architecture

### Backend (`/backend`)
- **Node.js + Express**: RESTful API server
- **WebSocket (Socket.io)**: Real-time communication
- **PostgreSQL**: Primary database for persistent data
- **Redis**: Message broker for real-time updates

### Frontend (`/frontend`)
- **React 18**: Modern UI framework
- **Tailwind CSS**: Utility-first styling
- **Leaflet.js**: Interactive maps
- **PWA Support**: Offline capabilities

### Simulator (`/simulator`)
- **Bus Movement Simulation**: Moves buses along predefined routes
- **Position Updates**: Publishes positions to Redis and PostgreSQL
- **Configurable Timing**: Updates every 5 seconds

## 🗄️ Database Schema

```sql
routes (id, name, created_at)
stops (id, route_id, name, lat, lon, order_index, created_at)
buses (id, route_id, bus_number, is_active, created_at)
positions (id, bus_id, lat, lon, timestamp)
```

## 🚀 Quick Start

### Prerequisites
- Docker and Docker Compose
- Git

### 1. Clone the Repository
```bash
git clone <repository-url>
cd movie-bot
```

### 2. Start the Application
```bash
docker-compose up
```

This command will:
- Start PostgreSQL database with sample data
- Start Redis for real-time messaging
- Build and start the backend API server
- Build and start the React frontend
- Start the bus simulator

### 3. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **API Health Check**: http://localhost:3001/api/health

## 📡 API Endpoints

### Routes
- `GET /api/routes` - Get all routes
- `GET /api/routes/:id` - Get route details with stops and buses

### Buses
- `GET /api/buses` - Get all active buses with positions
- `GET /api/buses/route/:routeId` - Get buses for a specific route
- `GET /api/buses/:busId/positions` - Get bus position history

### ETA
- `GET /api/eta/stop/:stopId` - Get ETA for a specific stop

### Health
- `GET /api/health` - API health check

## 🧪 Testing the System

### 1. View Live Map
1. Open http://localhost:3000
2. Select a route from the dropdown
3. Watch buses move in real-time on the map
4. Click on bus stops to see ETA information

### 2. Monitor API
```bash
# Check API health
curl http://localhost:3001/api/health

# Get all routes
curl http://localhost:3001/api/routes

# Get buses for a route
curl http://localhost:3001/api/buses/route/1

# Get ETA for a stop
curl http://localhost:3001/api/eta/stop/1
```

### 3. WebSocket Testing
The frontend automatically connects to WebSocket for real-time updates. You can monitor the browser console to see connection status and bus position updates.

## 🛠️ Development Setup

### Local Development (without Docker)

#### Backend
```bash
cd backend
npm install
cp .env.example .env  # Edit with your database credentials
npm run migrate      # Set up database
npm run dev          # Start development server
```

#### Frontend
```bash
cd frontend
npm install
npm start            # Start React development server
```

#### Simulator
```bash
cd simulator
npm install
npm start            # Start bus simulator
```

### Environment Variables

Create `.env` files in each service directory:

#### Backend (.env)
```
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=bus_tracking
DB_USER=postgres
DB_PASSWORD=password
REDIS_HOST=localhost
REDIS_PORT=6379
```

#### Frontend (.env)
```
REACT_APP_API_URL=http://localhost:3001/api
REACT_APP_SOCKET_URL=http://localhost:3001
```

## 📁 Project Structure

```
├── backend/                 # Node.js API server
│   ├── config/             # Database and Redis configuration
│   ├── routes/             # API route handlers
│   ├── scripts/            # Database migration scripts
│   ├── server.js           # Main server file
│   └── package.json
├── frontend/               # React application
│   ├── public/             # Static assets
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── services/       # API and WebSocket services
│   │   └── App.js          # Main app component
│   ├── Dockerfile
│   └── package.json
├── simulator/              # Bus simulation script
│   ├── config/             # Database and Redis configuration
│   ├── simulator.js        # Main simulator logic
│   └── package.json
├── docker-compose.yml      # Docker orchestration
└── README.md
```

## 🔧 Configuration

### Bus Simulation
The simulator moves buses along routes every 5 seconds. You can modify the timing in `simulator/simulator.js`:

```javascript
// Change update interval (currently 5000ms = 5 seconds)
this.simulationInterval = setInterval(() => {
  this.simulationStep();
}, 5000);
```

### Map Configuration
The map center and zoom level can be adjusted in `frontend/src/components/Map.js`:

```javascript
<MapContainer
  center={[40.7128, -74.0060]}  // NYC coordinates
  zoom={13}
  // ...
>
```

## 🚦 Monitoring and Logs

### View Logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f simulator
```

### Health Checks
- Backend: http://localhost:3001/api/health
- Database: Check Docker container status
- Redis: Check Docker container status

## 🔄 Data Flow

1. **Simulator** generates bus positions every 5 seconds
2. **Positions** are saved to PostgreSQL database
3. **Redis** receives position updates via pub/sub
4. **Backend** subscribes to Redis and broadcasts via WebSocket
5. **Frontend** receives real-time updates and updates the map
6. **Users** see live bus movements and can check ETAs

## 🛡️ Security Considerations

- Environment variables for sensitive data
- Input validation on API endpoints
- CORS configuration for cross-origin requests
- Non-root Docker containers

## 📱 PWA Features

The frontend includes PWA capabilities:
- Service worker for offline functionality
- App manifest for installation
- Responsive design for mobile devices

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Ensure PostgreSQL container is running
   - Check database credentials in environment variables

2. **WebSocket Connection Failed**
   - Verify backend is running on port 3001
   - Check browser console for connection errors

3. **Map Not Loading**
   - Ensure Leaflet CSS is loaded
   - Check for JavaScript errors in browser console

4. **Buses Not Moving**
   - Check simulator container logs
   - Verify Redis connection

### Reset Everything
```bash
docker-compose down -v  # Remove volumes (deletes data)
docker-compose up --build  # Rebuild and start
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

- [Leaflet.js](https://leafletjs.com/) for mapping
- [Socket.io](https://socket.io/) for real-time communication
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [React](https://reactjs.org/) for the frontend framework
