import mongoose from "mongoose";
const Schema = mongoose.Schema;

const userSchema = new Schema({
    email: String,
    address: String,
    privateKey: String,
}, { timestamps: true })

const RampUserModel = mongoose.model("rampuser", userSchema);

export default RampUserModel