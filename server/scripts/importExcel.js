const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { importExcelData } = require('../utils/excelImport');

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
        
        const fileBuffer = fs.readFileSync(filePath);
        const result = await importExcelData(fileBuffer, { mode: 'merge' });
        
        if (result.success) {
            console.log('Data import completed successfully.');
            process.exit(0);
        } else {
            console.error('Error importing data:', result.error);
            process.exit(1);
        }
    } catch (err) {
        console.error('Error importing data:', err);
        process.exit(1);
    }
}
