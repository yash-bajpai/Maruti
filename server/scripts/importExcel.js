const mongoose = require('mongoose');
const xlsx = require('xlsx');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const Alarm = require('../models/Alarm');

const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/maruti_alarm_db';

mongoose.connect(mongoURI).then(() => {
    console.log('Connected to MongoDB.');
    importData();
}).catch(err => {
    console.error('Failed to connect to MongoDB', err);
    process.exit(1);
});

async function importData() {
    try {
        const filePath = path.join(__dirname, '../../maruti_alarm_dataset_10000.xlsx');
        console.log(`Reading Excel file from ${filePath}...`);
        
        const workbook = xlsx.readFile(filePath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        console.log('Parsing data...');
        const data = xlsx.utils.sheet_to_json(sheet);
        console.log(`Found ${data.length} records. Beginning upsert operation...`);

        // We can do bulk write for performance
        const bulkOps = data.map(record => ({
            updateOne: {
                filter: { id: record.id },
                update: { $set: record },
                upsert: true
            }
        }));

        // Execute bulk write in batches to not overload memory
        const batchSize = 1000;
        for (let i = 0; i < bulkOps.length; i += batchSize) {
            const batch = bulkOps.slice(i, i + batchSize);
            await Alarm.bulkWrite(batch);
            console.log(`Processed ${Math.min(i + batchSize, bulkOps.length)} / ${bulkOps.length} records.`);
        }

        console.log('Data import completed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('Error importing data:', err);
        process.exit(1);
    }
}
