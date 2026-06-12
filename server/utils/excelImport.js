const xlsx = require('xlsx');
const Alarm = require('../models/Alarm');

/**
 * Shared Excel import utility
 * Parses Excel file and performs bulk upsert or replace operation
 * 
 * @param {Buffer} fileBuffer - File buffer from multer
 * @param {Object} options - { mode: 'merge' | 'replace' }
 * @returns {Promise<Object>} - { success, recordsRead, insertedCount, updatedCount, error }
 */
async function importExcelData(fileBuffer, options = { mode: 'merge' }) {
    try {
        const workbook = xlsx.read(fileBuffer, { type: 'buffer', cellDates: true });
        const sheetName = workbook.SheetNames[0];
        
        if (!sheetName) {
            throw new Error('Excel file has no sheets');
        }
        
        const sheet = workbook.Sheets[sheetName];
        const data = xlsx.utils.sheet_to_json(sheet);
        
        if (!data || data.length === 0) {
            throw new Error('Excel file contains no data rows');
        }
        
        console.log(`[Excel Import] Parsed ${data.length} records from Excel.`);
        
        // If mode is 'replace', clear existing data first
        if (options.mode === 'replace') {
            console.log('[Excel Import] Mode: REPLACE - Clearing existing alarm data...');
            await Alarm.deleteMany({});
            console.log('[Excel Import] Cleared all existing records.');
        } else {
            console.log('[Excel Import] Mode: MERGE - Upserting records...');
        }
        
        // Build bulk operations
        const bulkOps = data.map(record => ({
            updateOne: {
                filter: { id: record.id },
                update: { $set: record },
                upsert: true
            }
        }));
        
        // Execute in batches
        const batchSize = 1000;
        let totalInserted = 0;
        let totalUpdated = 0;
        
        for (let i = 0; i < bulkOps.length; i += batchSize) {
            const batch = bulkOps.slice(i, i + batchSize);
            const result = await Alarm.bulkWrite(batch);
            
            totalInserted += result.upsertedCount || 0;
            totalUpdated += result.modifiedCount || 0;
            
            const processed = Math.min(i + batchSize, bulkOps.length);
            console.log(`[Excel Import] Processed ${processed} / ${bulkOps.length} records.`);
        }
        
        console.log(`[Excel Import] Import completed. Inserted: ${totalInserted}, Updated: ${totalUpdated}`);
        
        return {
            success: true,
            recordsRead: data.length,
            insertedCount: totalInserted,
            updatedCount: totalUpdated,
            error: null
        };
        
    } catch (err) {
        console.error('[Excel Import] Error:', err.message);
        return {
            success: false,
            recordsRead: 0,
            insertedCount: 0,
            updatedCount: 0,
            error: err.message
        };
    }
}

module.exports = { importExcelData };
