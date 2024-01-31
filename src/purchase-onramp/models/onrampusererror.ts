import mongoose from "mongoose";
const Schema = mongoose.Schema;

const errorSchema = new Schema({
    email: String,
    invoice_id: String,
    error: String
}, { timestamps: true })

const RampUserErrorModel = mongoose.model("rampusererror", errorSchema);

export default RampUserErrorModel