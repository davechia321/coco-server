import mongoose from "mongoose";
const Schema = mongoose.Schema;

const txSchema = new Schema({
    email: String,
    invoice_id: String,
    address: String,
    tx_hash: String,
}, { timestamps: true })

const RampUserTxModel = mongoose.model("rampusertx", txSchema);

export default RampUserTxModel