import axios from "axios";
import { Response, Request, NextFunction } from "express";
import { createHash } from "crypto";
import cryptoRampData from "../data-access";
import cryptoPurchaseService from "../services";
import { PaylableTokensController } from "../../blockchain/controller";
import { AdminSettingController } from "../../admin/controller/setting";
import config from '../../../config.json';

const backend_baseUrl = config.BASE_BACKEND_URL;
const frontend_baseUrl = config.BASE_FRONTEND_URL;
const ramp_url = config.RAMPPAYMENT_URL;
const ramp_api = config.RAMPPAYMENT_API;
const minAmount = config.Min_Ramp_Buy_Amount;

const onrampController = {
  getprice: async (req: Request, res: Response) => {
    try {
      console.log('get price in cryptoramp ::', req.body)
      const { cryptocurrency } = req.body;
      const token: any = await PaylableTokensController.findOne({ symbol: cryptocurrency });
      if (!token) {
        return res.status(200).send({ state: "failure" });
      }
      console.log('tokenInfo  ::', token)
      return res.status(200).send({ state: "success", price: token.usd })
    } catch (err: any) {
      return res.status(200).send({ state: "failure" })
    }
  },

  pay: async (req: any, res: Response) => {
    try {
      console.log('pay  ::', req.body, req.user)
      const { cryptocurrency, buyAmount, currency } = req.body;
      const email = req.user.email;
      const userAddress = req.user.address;
      const isMetamask = req.user.isMetamask;
      const prices = await PaylableTokensController.getPrices(cryptocurrency || "Ethereum");
      let price;
      switch (currency) {
        case "USD":
          price = prices[0]?.usd;
          break;
        case "EUR":
          price = prices[0]?.eur;
          break;
        default:
          price = prices[0]?.jpy;
          break;
      }
      const exchangeFee = ((await AdminSettingController.getSetting())?.exchangeFee || 1) / 100;
      // request data
      const fiat_amount = Number((Number(Number(buyAmount * price).toFixed(0)) * (1 + exchangeFee)).toFixed(0)) * 100;
      console.log("fiat_amount  ::", fiat_amount)
      if (fiat_amount < minAmount) {
        return res.status(200).send({ state: "failure" })
      }
      const now = new Date().getTime();
      const orderId = cryptoPurchaseService.getOrderId();
      const key = await cryptoPurchaseService.getKey();
      let address;
      if (isMetamask) {
        address = userAddress
      } else {
        address = config[`${cryptocurrency}`];
      }
      const customer_id = await cryptoPurchaseService.getCustomerID(userAddress);

      await cryptoRampData.CryptoRampDB.create({
        email: email,
        crypto_amount: buyAmount,
        fiat_amount: fiat_amount,
        user_address: userAddress,
        metamask: isMetamask,
        created_date: String(now),
        payment_ack_url: `${backend_baseUrl}/api/cryptoramp/checkpayment/${key}`,
        callback_url: `${backend_baseUrl}/api/cryptoramp/checkpayment/${key}`,
        cancel_callback: `${backend_baseUrl}/api/cryptoramp/checkpayment/${key}`,
        order_id: orderId,
        key: key,
        billing_details: {
          merchant_customer_id: customer_id,
        },
        crypto_data: {
          currency: cryptocurrency,
          address: address
        }
      })

      const payerInfo = await cryptoRampData.CryptoRampDB.findOne({ filter: { order_id: orderId } })
      const user_redirect_url = `${frontend_baseUrl}/check-cryptoramp/${orderId}`;

      const reqData: any = {
        fiat_amount: Number(payerInfo.fiat_amount),
        fiat_currency: payerInfo.fiat_currency,
        payment_ack_url: payerInfo.payment_ack_url,
        callback_url: payerInfo.callback_url,
        cancel_callback: payerInfo.cancel_callback,
        user_redirect_url: user_redirect_url,
        timeout_in_sec: payerInfo.timeout_in_sec,
        offer_skin: payerInfo.offer_skin,
        billing_details: {
          merchant_customer_id: payerInfo.billing_details.merchant_customer_id
        },
        crypto_data: {
          currency: payerInfo.crypto_data.currency,
          address: payerInfo.crypto_data.address
        }
      }
      if (!isMetamask) {
        reqData.billing_details.payer_email = payerInfo.email;
      }
      console.log("reqData  :::", reqData);

      const result = await axios.post(
        ramp_url,
        reqData,
        {
          headers: { "x-xco-authorization": ramp_api }
        })

      const invoice_id = result.data[0].invoice_id
      console.log(result.data[0]);
      if (invoice_id) {
        await cryptoRampData.CryptoRampDB.update({ filter: { order_id: orderId }, update: { invoice_id: invoice_id } })
        return res.status(200).send({ state: "success", redirectUrl: result.data[0].invoice_url })
      } else {
        return res.status(200).send({ state: 'failure', redirectUrl: '' })
      }
    } catch (err: any) {
      console.log("pay cryptoramp error  ::", err.message)
      return res.status(200).send({ state: "failure" })
    }

  },

  checkpay: async (req: Request, res: Response) => {
    try {
      console.log('checkpay', req.body)
      const data = req.body;
      const key = req.params.reqId;
      console.log("key  ::", key);
      const invoiceID = data.invoice_id;
      const tx = data.crypto_transfer;
      const result = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID, key: key } });
      if (!result) return res.status(200).send({ state: "failure" });
      if (tx && result.state === "pending") {
        const valid = cryptoPurchaseService.validateExpiry(result.timeout_in_sec, result.created_date);
        if (valid) {
          await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "completed", tx_hash: tx.tx_hash } });
          if (!result.metamask) {
            await cryptoPurchaseService.addBalance(invoiceID);
            await cryptoPurchaseService.addAlert(result.user_address, result.crypto_amount, result.crypto_data.currency)
          }
        } else {
          await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
        }
      } else if (result.state === "completed") {
        return res.status(200).send({ state: "failure", message: "conflict invoice id" })
      } else {
        await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
      }
      return res.status(200).send({ state: "success" });
    } catch (err: any) {
      console.log("checkpay error", err);
      return res.status(200).send({ state: "failure" });
    }
  },

  confirmpay: async (req: Request, res: Response) => {
    try {
      console.log("confirmpay", req.body)
      const order_id = req.body.order_id;
      const payerInfo = await cryptoRampData.CryptoRampDB.findOne({ filter: { order_id: order_id } });
      if (!payerInfo) {
        return res.status(200).send({ state: "notfound" })
      }

      if (payerInfo.state === "pending") {
        return res.status(200).send({ state: "pending" })
      }

      if (payerInfo.state === "completed" && payerInfo.tx_hash) {
        return res.status(200).send({ state: "success" })
      }

      return res.status(200).send({ state: "failure" })
    } catch (err: any) {
      console.log("confirmpay error", err);
      return res.status(200).send({ state: "failure" })
    }
  }

}

export default onrampController 