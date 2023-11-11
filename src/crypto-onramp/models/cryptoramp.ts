import mongoose from "mongoose";
const Schema = mongoose.Schema;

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
    created_date: {
        type: String,
        'default': ''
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
            'default': 'ETH'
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

const CryptoRampModel = mongoose.model("cryptoramp", rampSchema);

export default CryptoRampModel 