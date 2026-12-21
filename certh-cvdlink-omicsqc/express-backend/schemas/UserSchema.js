const mongoose = require('mongoose')
// OBSOLETE, USING KEYCLOAK 
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, minLength: 4, maxLength: 64, trim:true },
    email: { type: String, required: true, unique: true, minLength: 5, maxLength: 255, trim:true,lowercase: true },
    password: { type: String, required: true, select: false },
    firstname: { type: String, minLength: 2, maxLength: 64, trim:true},
    lastname: { type: String, minLength: 2, maxLength: 64, trim:true },
    country: { type: String, minLength: 2, maxLength: 64 },
    roles: [{ type: String, enum:['ADMIN','RESEARCHER','CLINICIAN'],default: ['CLINICIAN'] }],
    referredby: {type: String, default:'-'}
},{
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);
