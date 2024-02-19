import mongoose from "mongoose";
import config from '../../../config/config.json';
const Schema = mongoose.Schema;
const title = config.RAMPTITLE;
const img = config.RAMPIMG;
const description = config.RAMPDESCRIPTION;
const timeout_in_sec = config.RAMPTIMEOUTINSEC;

const rampSchema = new Schema({
    email: String,
    crypto_amount: Number,
    fiat_amount: Number,
    user_address: String,
    metamask: {
        type: Boolean,
        'default': false
    },
    fiat_currency: {
        type: String,
        'default': 'USD'
    },
    crypto_currency: {
        type: String,
        'default': 'USDT'
    },
    created_date: {
        type: String,
        'default': ''
    },
    payment_ack_url: {
        type: String,
        'default': ''
    },
    cancel_callback: {
        type: String,
        'default': ''
    },
    timeout_in_sec: {
        type: Number,
        'default': timeout_in_sec
    },
    offer_skin: {
        title: {
            type: String,
            'default': title
        },
        image: {
            type: String,
            'default': img
        },
        description: {
            type: String,
            'default': description
        }
    },
    billing_details: {
        merchant_customer_id: {
            type: String,
            'default': ''
        }
    },
    order_id: {
        type: String,
        'default': ''
    },
    key: {
        type: String,
        'default': ''
    },
    invoice_id: {
        type: String,
        'default': ''
    },
    // crypto_data: {
    //     currency: {
    //         type: String,
    //         'default': 'MATIC'
    //     },
    //     address: {
    //         type: String,
    //         'default': defaultAddress
    //     }
    // },
    state: {
        type: String,
        'default': 'pending'
    }
}, { timestamps: true })

const CryptoRampModel = mongoose.model("cryptoramp", rampSchema);

export default CryptoRampModel 