import mongoose from "mongoose";
import config from '../../../config/config.json';
const Schema = mongoose.Schema;
const title = config.RAMPTITLE;
const img = config.RAMPIMG;
const description = config.RAMPDESCRIPTION;
const timeout_in_sec = config.RAMPTIMEOUTINSEC;

const rampSchema = new Schema({
    user_id: String,
    payer_email: String,
    transaction_id: String,
    fiat_amount: Number,
    user_redirect_url: String,
    webhook_url: String,
    created_date: {
        type: String,
        'default': ''
    },
    fiat_currency: {
        type: String,
        'default': 'USD'
    },
    payment_ack_url: {
        type: String,
        'default': ''
    },
    // callback_url: {
    //     type: String,
    //     'default': ''
    // },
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
    //         'default': 'USDT'
    //     },
    //     address: {
    //         type: String,
    //         'default': '0x37eD654D91505a8512949859fB2f466DE6c4F8B2'
    //     }
    // },
    state: {
        type: String,
        'default': 'pending'
    }
}, { timestamps: true })

const RampModel = mongoose.model("ramppayment", rampSchema);

export default RampModel 