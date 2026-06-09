const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const Alarm = require('./models/Alarm');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/maruti_alarm_db';

app.use(cors());
app.use(express.json());

// Serve static frontend files from parent directory
app.use(express.static(path.join(__dirname, '../')));

mongoose.connect(MONGO_URI).then(() => {
    console.log('Connected to MongoDB.');
}).catch(err => {
    console.error('Failed to connect to MongoDB', err);
});

// Helper to build match query from filters
function buildMatchQuery(req) {
    const { line, shift, severity, search } = req.query;
    let query = {};
    if (line && line !== 'All') query.mfgLine = line;
    if (shift && shift !== 'All') query.shift = shift;
    if (severity && severity !== 'All') query.type = severity;
    if (search) {
        query.$or = [
            { description: { $regex: search, $options: 'i' } },
            { id: { $regex: search, $options: 'i' } },
            { equipment: { $regex: search, $options: 'i' } },
            { station: { $regex: search, $options: 'i' } },
            { group: { $regex: search, $options: 'i' } }
        ];
    }
    return query;
}

// GET /api/dashboard
app.get('/api/dashboard', async (req, res) => {
    try {
        const query = buildMatchQuery(req);
        const alarms = await Alarm.find(query);
        
        const totalAlarms = alarms.length;
        const totalDowntimeSec = alarms.reduce((acc, a) => acc + (a.duration || 0), 0);
        const criticalCount = alarms.filter(a => a.type === 'Critical').length;
        const distinctTypes = new Set(alarms.map(a => a.description)).size;
        
        const groups = {};
        alarms.forEach(a => {
            groups[a.description] = (groups[a.description] || 0) + (a.duration || 0);
        });
        let topDesc = "N/A";
        let maxDur = 0;
        Object.keys(groups).forEach(k => {
            if (groups[k] > maxDur) {
                maxDur = groups[k];
                topDesc = k;
            }
        });

        res.json({
            totalAlarms,
            totalDowntimeSec,
            criticalCount,
            distinctTypes,
            topAlarm: topDesc
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/alarms
app.get('/api/alarms', async (req, res) => {
    try {
        const query = buildMatchQuery(req);
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const sortCol = req.query.sortCol || 'duration';
        const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

        const skip = (page - 1) * limit;
        
        let sortQuery = {};
        sortQuery[sortCol] = sortDir;

        const [alarms, totalCount] = await Promise.all([
            Alarm.find(query).sort(sortQuery).skip(skip).limit(limit),
            Alarm.countDocuments(query)
        ]);

        res.json({
            alarms,
            totalCount,
            page,
            totalPages: Math.ceil(totalCount / limit)
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/summary
app.get('/api/summary', async (req, res) => {
    try {
        // We can do aggregation
        let matchQuery = {};
        const { severity } = req.query;
        if (severity === "CRITICAL") matchQuery.type = "Critical";
        if (severity === "HIGH") matchQuery.type = { $in: ["Critical", "Fault"] };
        if (severity === "MEDIUM") matchQuery.type = { $in: ["Warning", "Info"] };

        const pipeline = [
            { $match: matchQuery },
            {
                $group: {
                    _id: "$description",
                    id: { $first: "$id" },
                    severity: { $first: "$type" },
                    occurrences: { $sum: 1 },
                    totalDowntime: { $sum: "$duration" },
                    linesSet: { $addToSet: "$mfgLine" },
                    equipmentsSet: { $addToSet: "$equipment" }
                }
            },
            {
                $project: {
                    _id: 0,
                    description: "$_id",
                    id: 1,
                    severity: 1,
                    occurrences: 1,
                    totalDowntime: 1,
                    uniqueLines: { $size: "$linesSet" },
                    uniqueEquipments: { $size: "$equipmentsSet" }
                }
            },
            { $sort: { totalDowntime: -1 } }
        ];

        const results = await Alarm.aggregate(pipeline);
        res.json(results);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/pareto
app.get('/api/pareto', async (req, res) => {
    try {
        const pipeline = [
            {
                $group: {
                    _id: "$description",
                    totalDowntime: { $sum: "$duration" },
                    occurrences: { $sum: 1 }
                }
            },
            { $sort: { totalDowntime: -1 } },
            { $limit: 10 },
            {
                $project: {
                    _id: 0,
                    description: "$_id",
                    totalDowntime: 1,
                    occurrences: 1
                }
            }
        ];
        const results = await Alarm.aggregate(pipeline);
        const grandTotalObj = await Alarm.aggregate([{ $group: { _id: null, total: { $sum: "$duration" } } }]);
        const grandTotal = grandTotalObj.length > 0 ? grandTotalObj[0].total : 0;
        
        res.json({ topTen: results, grandTotal });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/analytics
app.get('/api/analytics', async (req, res) => {
    try {
        const pipeline = [
            {
                $group: {
                    _id: "$mfgLine",
                    activeAlarmsCount: { $sum: 1 },
                    downtimeSec: { $sum: "$duration" }
                }
            }
        ];
        const results = await Alarm.aggregate(pipeline);
        
        // Map the results to object keyed by line
        const analyticsByLine = {};
        results.forEach(r => {
            const penalty = (r.downtimeSec / 10000);
            const availability = Math.max(70, 98.5 - penalty).toFixed(1);
            analyticsByLine[r._id] = {
                activeAlarmsCount: r.activeAlarmsCount,
                downtimeSec: r.downtimeSec,
                availability
            };
        });
        
        res.json(analyticsByLine);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Fallback for SPA or unknown routes
app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
