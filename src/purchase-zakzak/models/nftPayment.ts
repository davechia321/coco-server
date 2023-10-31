import mongoose from "mongoose";
const Schema = mongoose.Schema;

const nftPaymentSchema = new Schema({
    date: Number,
    reqID: String,
    userId: String,
    email: String,
    amount: String,
    webhookUrl: String,
    transactionId: String,
    status: String,
    html: String,
    message: String,
    txid: String,
    credit_txn: String,
    redirectUrl: String
}, { timestamps: true })

const NFTpayment = mongoose.model("nftPayment", nftPaymentSchema);

export { NFTpayment }