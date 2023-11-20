import mongoose from "mongoose";
const Schema = mongoose.Schema;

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
    callback_url: {
        type: String,
        'default': ''
    },
    cancel_callback: {
        type: String,
        'default': ''
    },
    timeout_in_sec: {
        type: Number,
        'default': 3600
    },
    offer_skin: {
        title: {
            type: String,
            'default': 'Mecha art'
        },
        image: {
            type: String,
            'default': 'https://testnet.mecha.art/static/media/logo.1fa4a7ec.svg'
        },
        description: {
            type: String,
            'default': 'This is a marketplace for Mecha NFTs'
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
    crypto_data: {
        currency: {
            type: String,
            'default': 'USDT'
        },
        address: {
            type: String,
            'default': '0x37eD654D91505a8512949859fB2f466DE6c4F8B2'
        }
    },
    state: {
        type: String,
        'default': 'pending'
    },
    tx_hash: {
        type: String,
        'default': ''
    }
}, { timestamps: true })

const RampModel = mongoose.model("ramppayment", rampSchema);

export default RampModel 