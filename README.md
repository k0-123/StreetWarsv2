# StreetWars v2 🏃⚔️

StreetWars V2 is a gamified location-based multiplayer fitness app that transforms real-world running and walking tracks into an active territory conquest board game. Players select a Crew (Cobalt, Crimson, Forest), run through physical city blocks to claim them, defend territories from rivals, and capture historical landmarks.

## 🚀 Key Features
* **Real-time Territory Conquest**: Run/walk in the real world to map coordinates to grid blocks and claim turf.
* **Multiplayer Crew Dynamics**: Team up and compete against rival guilds on the city map.
* **Historical Landmark Raids**: Claim and defend highly-coveted local landmarks (e.g., Jaipur's Hawa Mahal) for massive XP rewards.
* **Leaderboards & Progression**: Level up from a *Pavement Rookie* to *Lord of the City*, and complete weekly/daily active challenges.

## 💻 Tech Stack
* **Frontend Mobile Client**: React Native, Expo, Tailwind CSS, background location tasking.
* **Web Dashboard**: React Router v7, Vite, Chakra UI, Vis.gl / Google Maps API.
* **Backend API**: Hono Server (Node.js runtime), Stripe for in-app purchases.
* **Database & Auth**: Neon Serverless SQL Database (PostgreSQL) and Supabase Authentication.

## 📁 Repository Structure
```text
├── anything/
│   ├── apps/
│   │   ├── mobile/     # React Native Expo client app
│   │   └── web/        # React Router v7 web dashboard
├── pitch-deck.html     # Interactive 4-slide pitch deck presentation
└── README.md           # Project documentation
```

## 🛠️ Getting Started

### Prerequisites
* [Node.js](https://nodejs.org/) (v18+)
* [Bun](https://bun.sh/) (preferred for web app package management)

### Running the Web Client
1. Navigate to web directory:
   ```bash
   cd anything/apps/web
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run developer build:
   ```bash
   npm run dev
   ```

### Running the Mobile Client
1. Navigate to mobile directory:
   ```bash
   cd anything/apps/mobile
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start Expo Go:
   ```bash
   npx expo start
   ```
