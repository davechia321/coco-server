import mongoose from "mongoose";
const Schema = mongoose.Schema;

// Request Schema
const RequestSchema = new Schema(
	{
		userAddress: {
			type: String,
			index: true,
		},
		amount: {
			type: String, // token amount
		},
		acceptedToken: {
			type: String, // token address
		},
		tokenDecimals: {
			type: Number
		},
		tokenSymbol: {
			type: String
		},
		price: {
			type: String,
		},
		currency: {
			type: String,
		},
		status: {
			type: String,
			default: "initiate", // initiate ,pending, onprocessing, success, failed, rejected
		},
		isMetamask: {
			type: Boolean
		},
		tx: {
			type: String,
		},

		// for zakzak
		sessionId: { type: String, index: true },
		userID: { type: String, },
		txID: { type: String },
		sign: { type: String },
		credit_txn: { type: String },
		message: { type: String },
		signTargetStr: { type: String }
	},
	{ timestamps: true }
);


const CreditCardSchema = new Schema(
	{
		address: {
			type: String,
		},
		customerid: {
			type: String,
		},
		paymentmethodid: {
			type: String,
		},
		last4: {
			type: String
		}
	},
	{ timestamps: true }
);


const CryptoTradeHistory = new Schema({
	date: Date,
	tradeVolumeUsd: Number,
	tradeVolumeJpy: Number,
	symbol: String,
	tradeVolumeSymbol: Number,
	feeSymbol: Number,
	feeJpy: Number
})

const ZakZakHtmlSchema = new Schema({
	date: Number,
	reqId: String,
	userAddr: String,
	loadCount: Number,
	html: String,
}, { timestamps: true })

export const CryptoTrades = mongoose.model("cryptotrades", CryptoTradeHistory);
export const ExchangeRequests = mongoose.model("ExchangeRequests", RequestSchema);
export const CreditCard = mongoose.model("CreditCard", CreditCardSchema);
export const ZakZakPages = mongoose.model("zakzakpages", ZakZakHtmlSchema);
