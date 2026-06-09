# Maruti Suzuki Industrial Alarm Analytics

An industrial alarm analytics platform designed for automotive manufacturing lines. This application processes large alarm datasets (10,000+ records) from an Excel spreadsheet, stores them in a MongoDB database, and visualizes them on a modern interactive dashboard with real-time statistics, pagination, filters, and pareto analysis.

---

## Features

- **MongoDB Integration**: Dynamic querying and aggregation using MongoDB + Mongoose.
- **Auto Data Ingestion**: Seamless ingestion script to parse Excel files and upsert them to MongoDB with indexes to guarantee fast query speeds.
- **Comprehensive KPI Metrics**: Tracking of total alarms, total downtime, average downtime per alarm, and critical alarm ratio.
- **Advanced Filters**: Filter alarms by specific manufacturing line, shift (A, B, C), and severity (Critical, Fault, Warning, Info).
- **Data Table**: Paginated, sortable, and searchable list of all active/inactive alarms.
- **Top 10 Pareto Distribution**: Interactive chart showing the primary alarm causes sorted by total cumulative downtime.
- **Manufacturing Line Analytics**: Live availability percentages and alarm counts per manufacturing line (e.g., Press Shop, Weld Shop, Paint Shop, Assembly).

---

## Technical Stack

- **Frontend**: Vanilla HTML5, CSS3, and JavaScript (ES6+).
- **Backend**: Node.js, Express.js.
- **Database**: MongoDB (via Mongoose ODM).
- **Excel Parser**: `xlsx` (SheetJS).

---

## Project Structure

```text
Maruti/
├── app.js               # Frontend JavaScript logic (API requests, UI rendering)
├── index.html           # Main dashboard UI structure
├── style.css            # Styles and visual design system
├── data.py              # Mock data generator (Python)
├── maruti_alarm_dataset_10000.xlsx  # Source Excel data
├── .gitignore           # Ignored files for version control
└── server/              # Backend directory
    ├── server.js        # Express server & API routes
    ├── package.json     # Node.js dependencies & scripts
    ├── models/
    │   └── Alarm.js     # Mongoose Schema for alarms
    └── scripts/
        └── importExcel.js  # Excel parsing and DB ingestion script
```

---

## Getting Started

### 1. Prerequisites
Ensure you have the following installed on your machine:
* [Node.js](https://nodejs.org/) (v16 or higher)
* [MongoDB Community Server](https://www.mongodb.com/try/download/community) (running locally on default port `27017` or configured via remote URI)
* [MongoDB Compass](https://www.mongodb.com/try/download/compass) (optional graphical database client)

### 2. Installation
Clone the repository and install the backend dependencies:
```bash
git clone <your-repository-url>
cd Maruti/server
npm install
```

### 3. Ingest Data into MongoDB
Ensure the source Excel file (`maruti_alarm_dataset_10000.xlsx`) is present in the project root directory. Run the import script to read, parse, and upload the data to MongoDB:
```bash
# Inside Maruti/server directory
node scripts/importExcel.js
```
*Note: This script will create a database named `maruti_alarm_db`, populate the `alarms` collection, and create performance indexes.*

### 4. Running the Application
Start the Node.js API server:
```bash
# Inside Maruti/server directory
npm start
```
*(or run `node server.js` directly)*

### 5. Accessing the Dashboard
Open your browser and navigate to:
```text
http://localhost:3000
```

---

## API Endpoints

The Express server exposes the following REST APIs:

* `GET /api/dashboard` - Fetches high-level stats (total alarms, downtime, top alarm, etc.).
* `GET /api/alarms` - Retrieves paginated, sorted, and filtered alarm records.
* `GET /api/summary` - Aggregates data grouped by alarm type for the detailed summary view.
* `GET /api/pareto` - Generates data for top 10 downtime alarm causes.
* `GET /api/analytics` - Computes live availability metrics for each manufacturing line.
