import mongoose, { mongo } from "mongoose";

const Schema = mongoose.Schema;

const userSchema = new Schema({
    address: String,
    customer_id: String
}, { timestamps: true })

const CryptoRampUserModel = mongoose.model("cryptorampuser", userSchema);

export default CryptoRampUserModel
