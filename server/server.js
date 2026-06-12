const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const Alarm = require('./models/Alarm');
const { importExcelData } = require('./utils/excelImport');

const envPath = path.resolve(__dirname, '../.env');
require('dotenv').config({ path: envPath });

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/maruti_alarm_db';

app.use(cors());
app.use(express.json());

// Serve static frontend files from parent directory
app.use(express.static(path.join(__dirname, '../')));

// Configure multer for file uploads (memory storage for Excel files)
const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.xlsx', '.xls'].includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only .xlsx and .xls files are allowed'), false);
        }
    },
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

const mongooseOptions = {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 10000,
    family: 4,
    bufferCommands: false
};

mongoose.connect(MONGO_URI, mongooseOptions)
    .then(() => {
        console.log('Connected to MongoDB.');
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch(err => {
        console.error('Failed to connect to MongoDB', err);
        process.exit(1);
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

// Helper for mapping URL slugs to DB line names
function mapLineSlugToName(slug) {
    const clean = slug.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (clean.includes('assembly')) return 'Assembly A';
    if (clean.includes('machining')) return 'Machining';
    if (clean.includes('painting') || clean.includes('paint')) return 'Painting';
    if (clean.includes('stamping') || clean.includes('stamp')) return 'Stamping';
    if (clean.includes('welding') || clean.includes('weld')) return 'Welding';
    if (clean.includes('qatest') || clean.includes('qa')) return 'QA Test';
    if (clean.includes('packaging') || clean.includes('package')) return 'Packaging';
    if (clean.includes('logistics') || clean.includes('logistic')) return 'Logistics';
    if (clean.includes('engine')) return 'Engine';
    return slug;
}

// GET /api/line-analysis/:line
app.get('/api/line-analysis/:line', async (req, res) => {
    try {
        const lineName = mapLineSlugToName(req.params.line);
        const { search = '', sortCol = 'totalDowntime', sortDir = 'desc', page = '1', limit = '10' } = req.query;
        
        // 1. KPI Aggregation
        const kpiResult = await Alarm.aggregate([
            { $match: { mfgLine: lineName } },
            {
                $group: {
                    _id: null,
                    totalAlarms: { $sum: 1 },
                    totalDowntime: { $sum: "$duration" },
                    avgDowntime: { $avg: "$duration" },
                    criticalCount: { $sum: { $cond: [{ $eq: ["$type", "Critical"] }, 1, 0] } },
                    faultCount: { $sum: { $cond: [{ $eq: ["$type", "Fault"] }, 1, 0] } },
                    warningCount: { $sum: { $cond: [{ $eq: ["$type", "Warning"] }, 1, 0] } },
                    infoCount: { $sum: { $cond: [{ $eq: ["$type", "Info"] }, 1, 0] } }
                }
            }
        ]);
        
        const kpis = kpiResult[0] || {
            totalAlarms: 0,
            totalDowntime: 0,
            avgDowntime: 0,
            criticalCount: 0,
            faultCount: 0,
            warningCount: 0,
            infoCount: 0
        };
        
        const lineTotalDowntime = kpis.totalDowntime;
        const penalty = lineTotalDowntime / 10000;
        kpis.availability = parseFloat(Math.max(70, 98.5 - penalty).toFixed(1));
        kpis.mttr = kpis.totalAlarms > 0 ? Math.round(lineTotalDowntime / kpis.totalAlarms) : 0;
        // Cost factor: $15,000 per hour = $4.166... per second
        kpis.downtimeCost = Math.round(lineTotalDowntime * (15000 / 3600));
        
        // 2. Fetch unique contributors grouped by description
        const contributorsResult = await Alarm.aggregate([
            { $match: { mfgLine: lineName } },
            {
                $group: {
                    _id: "$description",
                    occurrences: { $sum: 1 },
                    totalDowntime: { $sum: "$duration" },
                    avgDuration: { $avg: "$duration" },
                    criticalCount: { $sum: { $cond: [{ $eq: ["$type", "Critical"] }, 1, 0] } },
                    faultCount: { $sum: { $cond: [{ $eq: ["$type", "Fault"] }, 1, 0] } },
                    warningCount: { $sum: { $cond: [{ $eq: ["$type", "Warning"] }, 1, 0] } },
                    infoCount: { $sum: { $cond: [{ $eq: ["$type", "Info"] }, 1, 0] } }
                }
            }
        ]);
        
        let contributors = contributorsResult.map(c => ({
            description: c._id,
            occurrences: c.occurrences,
            totalDowntime: c.totalDowntime,
            averageDuration: Math.round(c.avgDuration),
            criticalCount: c.criticalCount,
            faultCount: c.faultCount,
            warningCount: c.warningCount,
            infoCount: c.infoCount,
            contribution: lineTotalDowntime > 0 ? parseFloat(((c.totalDowntime / lineTotalDowntime) * 100).toFixed(2)) : 0
        }));
        
        // 3. Extract Top 15 contributors
        const top15 = [...contributors]
            .sort((a, b) => b.totalDowntime - a.totalDowntime)
            .slice(0, 15)
            .map((c, idx) => ({ ...c, rank: idx + 1 }));
            
        // 4. Pareto chart data from Top 15
        let accumulatedDowntime = 0;
        const paretoData = top15.map(c => {
            accumulatedDowntime += c.totalDowntime;
            const cumPercent = lineTotalDowntime > 0 ? parseFloat(((accumulatedDowntime / lineTotalDowntime) * 100).toFixed(1)) : 0;
            return {
                description: c.description,
                totalDowntime: c.totalDowntime,
                cumPercent
            };
        });
        
        // 5. Apply table searching
        let filteredContributors = contributors;
        if (search) {
            const searchLower = search.toLowerCase();
            filteredContributors = filteredContributors.filter(c => 
                c.description.toLowerCase().includes(searchLower)
            );
        }
        
        // 6. Apply table sorting
        const dir = sortDir === 'asc' ? 1 : -1;
        filteredContributors.sort((a, b) => {
            let valA = a[sortCol];
            let valB = b[sortCol];
            if (typeof valA === 'string') {
                return valA.localeCompare(valB) * dir;
            }
            return (valA - valB) * dir;
        });
        
        // Compute absolute rank based on downtime
        const absoluteRankMap = new Map();
        [...contributors]
            .sort((a, b) => b.totalDowntime - a.totalDowntime)
            .forEach((c, idx) => {
                absoluteRankMap.set(c.description, idx + 1);
            });
            
        filteredContributors = filteredContributors.map(c => ({
            ...c,
            rank: absoluteRankMap.get(c.description)
        }));
        
        // 7. Apply pagination
        const p = parseInt(page) || 1;
        const lim = parseInt(limit) || 10;
        const totalCount = filteredContributors.length;
        const totalPages = Math.ceil(totalCount / lim);
        const paginatedTableData = filteredContributors.slice((p - 1) * lim, p * lim);
        
        // 8. Dynamic Hourly Trend Data
        const hourlyResult = await Alarm.aggregate([
            { $match: { mfgLine: lineName } },
            {
                $project: {
                    hourStr: { $substr: ["$onTime", 0, 2] }
                }
            },
            {
                $group: {
                    _id: "$hourStr",
                    count: { $sum: 1 },
                    downtime: { $sum: "$duration" }
                }
            },
            { $sort: { _id: 1 } }
        ]);
        
        let dynamicTrend = { labels: [], counts: [], downtimes: [] };
        hourlyResult.forEach(h => {
            dynamicTrend.labels.push(h._id + ":00");
            dynamicTrend.counts.push(h.count);
            dynamicTrend.downtimes.push(h.downtime);
        });
        
        // Group counts for Pie Chart
        const groupResult = await Alarm.aggregate([
            { $match: { mfgLine: lineName } },
            {
                $group: {
                    _id: "$group",
                    count: { $sum: 1 }
                }
            }
        ]);
        
        const groupCounts = {};
        groupResult.forEach(g => {
            groupCounts[g._id] = g.count;
        });
        
        // Scatter points sample
        const scatterAlarms = await Alarm.find({ mfgLine: lineName })
            .select('duration')
            .limit(100);
            
        const scatterPoints = scatterAlarms.map((a, idx) => ({
            x: 10 + (idx * 15) % 80,
            y: Math.min(100, a.duration / 30)
        }));
        
        // 9. Insights
        const top1 = top15[0] ? top15[0].description : 'N/A';
        const top1Percent = top15[0] ? top15[0].contribution : 0;
        
        const top3Downtime = top15.slice(0, 3).reduce((acc, c) => acc + c.totalDowntime, 0);
        const top3Percent = lineTotalDowntime > 0 ? parseFloat(((top3Downtime / lineTotalDowntime) * 100).toFixed(1)) : 0;
        
        const totalWarningCount = kpis.warningCount;
        const totalWarningDowntimeResult = await Alarm.aggregate([
            { $match: { mfgLine: lineName, type: 'Warning' } },
            { $group: { _id: null, total: { $sum: "$duration" } } }
        ]);
        const warningDowntime = totalWarningDowntimeResult[0] ? totalWarningDowntimeResult[0].total : 0;
        const warningDowntimePercent = lineTotalDowntime > 0 ? parseFloat(((warningDowntime / lineTotalDowntime) * 100).toFixed(1)) : 0;
        
        const insights = [
            `"${top1}" is the single largest issue, accounting for ${top1Percent}% of total downtime.`,
            `The top 3 alarm types contribute ${top3Percent}% of total line downtime.`,
            `Warning alarms account for ${kpis.totalAlarms > 0 ? ((totalWarningCount / kpis.totalAlarms) * 100).toFixed(0) : 0}% of events but contribute only ${warningDowntimePercent}% of total downtime.`
        ];
        
        res.json({
            lineName,
            kpis,
            dynamicTrend,
            groupCounts,
            scatterPoints,
            top15,
            paretoData,
            tableData: paginatedTableData,
            totalCount,
            totalPages,
            page: p,
            insights
        });
        
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/upload-excel
// Handles admin Excel file uploads with merge or replace modes
app.post('/api/upload-excel', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        
        const uploadMode = req.body.uploadMode || 'merge';
        const startTime = Date.now();
        
        // Validate upload mode
        if (!['merge', 'replace'].includes(uploadMode)) {
            return res.status(400).json({ error: 'Invalid upload mode. Must be "merge" or "replace".' });
        }
        
        console.log(`[Upload] Starting upload: mode=${uploadMode}, file=${req.file.originalname}`);
        
        // Use shared import utility
        const result = await importExcelData(req.file.buffer, { mode: uploadMode });
        
        if (!result.success) {
            return res.status(400).json({ 
                error: result.error || 'Excel import failed' 
            });
        }
        
        const timeTaken = Math.round((Date.now() - startTime) / 1000);
        
        console.log(`[Upload] Success: ${result.recordsRead} read, ${result.insertedCount} inserted, ${result.updatedCount} updated, ${timeTaken}s`);
        
        res.json({
            success: true,
            filename: req.file.originalname,
            recordsRead: result.recordsRead,
            insertedCount: result.insertedCount,
            updatedCount: result.updatedCount,
            timeTaken
        });
        
    } catch (err) {
        console.error('[Upload] Error:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Fallback for SPA or unknown routes
app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});
