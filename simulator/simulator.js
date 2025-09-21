const pool = require('./config/database');
const { redisClient, connectRedis } = require('./config/redis');

class BusSimulator {
  constructor() {
    this.buses = [];
    this.routes = [];
    this.routeStops = {};
    this.busPositions = {};
    this.isRunning = false;
  }

  async initialize() {
    try {
      await connectRedis();
      
      // Load routes and stops
      await this.loadRoutes();
      await this.loadBuses();
      await this.loadRouteStops();
      
      console.log('Simulator initialized with:');
      console.log(`- ${this.routes.length} routes`);
      console.log(`- ${this.buses.length} buses`);
      
      this.startSimulation();
    } catch (error) {
      console.error('Failed to initialize simulator:', error);
    }
  }

  async loadRoutes() {
    const result = await pool.query('SELECT * FROM routes ORDER BY id');
    this.routes = result.rows;
  }

  async loadBuses() {
    const result = await pool.query(`
      SELECT b.*, r.name as route_name 
      FROM buses b 
      JOIN routes r ON b.route_id = r.id 
      WHERE b.is_active = true
    `);
    this.buses = result.rows;
  }

  async loadRouteStops() {
    for (const route of this.routes) {
      const result = await pool.query(`
        SELECT * FROM stops 
        WHERE route_id = $1 
        ORDER BY order_index
      `, [route.id]);
      
      this.routeStops[route.id] = result.rows;
    }
  }

  initializeBusPositions() {
    // Initialize bus positions at the first stop of their route
    this.buses.forEach(bus => {
      const stops = this.routeStops[bus.route_id];
      if (stops && stops.length > 0) {
        this.busPositions[bus.id] = {
          currentStopIndex: 0,
          progress: 0, // 0-1 progress between current and next stop
          lat: stops[0].lat,
          lon: stops[0].lon
        };
      }
    });
  }

  calculatePosition(busId) {
    const bus = this.buses.find(b => b.id === busId);
    if (!bus) return null;

    const stops = this.routeStops[bus.route_id];
    if (!stops || stops.length === 0) return null;

    const position = this.busPositions[busId];
    const currentStop = stops[position.currentStopIndex];
    const nextStopIndex = (position.currentStopIndex + 1) % stops.length;
    const nextStop = stops[nextStopIndex];

    // Interpolate between current and next stop
    const lat = currentStop.lat + (nextStop.lat - currentStop.lat) * position.progress;
    const lon = currentStop.lon + (nextStop.lon - currentStop.lon) * position.progress;

    return { lat, lon };
  }

  updateBusPositions() {
    this.buses.forEach(bus => {
      const position = this.busPositions[bus.id];
      if (!position) return;

      // Move bus along the route
      position.progress += 0.02; // Move 2% closer to next stop each update

      if (position.progress >= 1.0) {
        // Reached next stop, move to next stop
        position.progress = 0;
        position.currentStopIndex = (position.currentStopIndex + 1) % this.routeStops[bus.route_id].length;
      }

      // Calculate new position
      const newPosition = this.calculatePosition(bus.id);
      if (newPosition) {
        position.lat = newPosition.lat;
        position.lon = newPosition.lon;
      }
    });
  }

  async savePositionsToDatabase() {
    const timestamp = new Date().toISOString();
    
    for (const bus of this.buses) {
      const position = this.busPositions[bus.id];
      if (!position) continue;

      try {
        await pool.query(`
          INSERT INTO positions (bus_id, lat, lon, timestamp)
          VALUES ($1, $2, $3, $4)
        `, [bus.id, position.lat, position.lon, timestamp]);
      } catch (error) {
        console.error(`Error saving position for bus ${bus.id}:`, error);
      }
    }
  }

  async publishPositionsToRedis() {
    for (const bus of this.buses) {
      const position = this.busPositions[bus.id];
      if (!position) continue;

      const positionData = {
        bus_id: bus.id,
        bus_number: bus.bus_number,
        route_id: bus.route_id,
        route_name: bus.route_name,
        lat: position.lat,
        lon: position.lon,
        timestamp: new Date().toISOString()
      };

      try {
        await redisClient.publish('bus-positions', JSON.stringify(positionData));
      } catch (error) {
        console.error(`Error publishing position for bus ${bus.id}:`, error);
      }
    }
  }

  async simulationStep() {
    try {
      this.updateBusPositions();
      await this.savePositionsToDatabase();
      await this.publishPositionsToRedis();
      
      console.log(`Updated positions for ${this.buses.length} buses at ${new Date().toLocaleTimeString()}`);
    } catch (error) {
      console.error('Error in simulation step:', error);
    }
  }

  startSimulation() {
    if (this.isRunning) return;

    this.initializeBusPositions();
    this.isRunning = true;

    console.log('Starting bus simulation...');
    
    // Run simulation every 5 seconds
    this.simulationInterval = setInterval(() => {
      this.simulationStep();
    }, 5000);

    // Initial simulation step
    this.simulationStep();
  }

  stopSimulation() {
    if (!this.isRunning) return;

    this.isRunning = false;
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
    }
    
    console.log('Bus simulation stopped');
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down simulator...');
  if (global.simulator) {
    global.simulator.stopSimulation();
  }
  await redisClient.quit();
  await pool.end();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down simulator...');
  if (global.simulator) {
    global.simulator.stopSimulation();
  }
  await redisClient.quit();
  await pool.end();
  process.exit(0);
});

// Start the simulator
const simulator = new BusSimulator();
global.simulator = simulator;
simulator.initialize().catch(error => {
  console.error('Failed to start simulator:', error);
  process.exit(1);
});
