const mongoose = require('mongoose');

const alarmSchema = new mongoose.Schema({
    id: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true },
    onTime: { type: String },
    offTime: { type: String },
    duration: { type: Number },
    group: { type: String, index: true },
    mfgLine: { type: String, index: true },
    equipment: { type: String },
    station: { type: String },
    shift: { type: String, index: true },
    type: { type: String, index: true }
});

module.exports = mongoose.model('Alarm', alarmSchema);
