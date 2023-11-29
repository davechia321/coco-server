import axios from "axios";
import * as  Elliptic from "elliptic";
import { Response, Request, NextFunction } from "express";
import rampPaymentData from "../data-access";
import config from '../../../config.json';
import purchaseServices from "../services";

const backend_baseUrl = config.BASE_BACKEND_URL;
const frontend_baseUrl = config.BASE_FRONTEND_URL;
const ramp_baseUrl = config.RAMPPAYMENT_URL;
const ramp_api = config.RAMPPAYMENT_API;
const ramp_min_amount = config.Min_Ramp_Buy_Amount;

const onrampController = {
  pay: async (req: Request, res: Response) => {
    try {
      console.log("pay", req.body)
      const { userId, email, amountOfMoney, transactionId, webhookUrl, redirectUrl } = req.body;
      const paymentInfo = await purchaseServices.getTransaction(transactionId);
      const tempAmount: number = Number(amountOfMoney);
      const minAmount: number = Number(ramp_min_amount) / 100;
      const reqid = purchaseServices.getOrderId();

      if (!!paymentInfo) {
        return res.status(409).send({
          errorCode: "transaction_id_conflict",
          message: "Conflict: TransactionId already exists"
        })
      }
      if (!tempAmount || tempAmount < minAmount) {
        throw new Error("amountOfMoney invalid");
      }
      const userAddress = await purchaseServices.getUserWallet(email);
      const customer_id = await purchaseServices.getCustomerID(userAddress);
      const reqAmount = tempAmount * 100;

      const reqData = {
        user_id: userId,
        payer_email: email,
        order_id: reqid,
        transaction_id: transactionId,
        fiat_amount: reqAmount,
        user_redirect_url: redirectUrl,
        webhook_url: webhookUrl,
        billing_details: {
          merchant_customer_id: customer_id,
        }
      }
      await rampPaymentData.RampPaymentDB.create(reqData);
      const tempUrl = frontend_baseUrl + '/create-ramppayment/' + reqid;
      return res.status(200).send({ state: "success", redirectUrl: tempUrl });
    } catch (err: any) {
      console.log('pay error', err);
      return res.status(200).send({ state: "processing error" });
    }
  },

  prepay: async (req: Request, res: Response) => {
    try {
      console.log("prepay", req.body)
      const order_id = req.body.order_id
      const payerInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: order_id } })
      if (!payerInfo) {
        return res.status(200).send({ state: "failure" })
      }
      const fiat_amount = payerInfo.fiat_amount;
      const payer_email = payerInfo.payer_email;
      return res.status(200).send({ state: "success", fiat_amount: fiat_amount, payer_email: payer_email });
    } catch (err: any) {
      console.log('prepay error', err);
      return res.status(200).send({ state: "failure" })
    }
  },

  createpay: async (req: Request, res: Response) => {
    try {
      console.log("createpay", req.body)
      const data = req.body;
      const orderId = data.orderid;
      const key = await purchaseServices.getKey();
      const now = new Date().getTime();
      const orderInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: orderId } });
      if (!orderInfo) {
        return res.status(200).send({ state: "failure" })
      }

      await rampPaymentData.RampPaymentDB.update({
        filter: { order_id: orderId },
        update: {
          created_date: String(now),
          payment_ack_url: `${backend_baseUrl}/api/purchase/checkpayment/${key}`,
          callback_url: `${backend_baseUrl}/api/purchase/checkpayment/${key}`,
          cancel_callback: `${backend_baseUrl}/api/purchase/checkpayment/${key}`,
          key: key
        }
      })

      const payerInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: orderId } });

      const user_redirect_url = `${frontend_baseUrl}/check-ramppayment/${orderId}`;

      const reqData = {
        fiat_amount: Number(payerInfo.fiat_amount),
        fiat_currency: payerInfo.fiat_currency,
        payment_ack_url: payerInfo.payment_ack_url,
        user_redirect_url: user_redirect_url,
        callback_url: payerInfo.callback_url,
        cancel_callback: payerInfo.cancel_callback,
        timeout_in_sec: payerInfo.timeout_in_sec,
        offer_skin: payerInfo.offer_skin,
        billing_details: {
          payer_email: payerInfo.payer_email,
          merchant_customer_id: payerInfo.billing_details.merchant_customer_id
        },
        crypto_data: {
          currency: payerInfo.crypto_data.currency,
          address: payerInfo.crypto_data.address
        }
      }
      const result = await axios.post(
        ramp_baseUrl,
        reqData,
        {
          headers: { "x-xco-authorization": ramp_api }
        })
      const invoice_id = result.data[0].invoice_id

      console.log(result.data[0]);

      if (invoice_id) {
        await rampPaymentData.RampPaymentDB.update({ filter: { order_id: orderId }, update: { invoice_id: invoice_id } })
        return res.status(200).send({ state: "success", redirectUrl: result.data[0].invoice_url })
      } else {
        return res.status(200).send({ state: 'failure', redirectUrl: '' })
      }
    } catch (err: any) {
      console.log("createpay error  ::", err)
      return res.status(200).send({ state: "failure", redirectUrl: '' })
    }
  },

  cancelpay: async (req: Request, res: Response) => {
    try {
      console.log("cancelpay", req.body);
      const orderId = req.body.orderid;
      const payerInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: orderId } });
      if (payerInfo) {
        const redirectUrl = payerInfo.user_redirect_url;
        await rampPaymentData.RampPaymentDB.remove({ filter: { order_id: orderId } });
        return res.status(200).send({ state: "success", redirectUrl: redirectUrl })
      } else {
        return res.status(200).send({ state: "failure" })
      }
    } catch (err: any) {
      console.log("cancelpay error ::", err)
      return res.status(200).send({ state: "failure", redirectUrl: '' })
    }
  },

  checkpay: async (req: Request, res: Response) => {
    try {
      console.log('checkpay', req.body)
      const data = req.body;
      const key = req.params.reqId;
      console.log("key  ::", key)
      const invoiceID = data.invoice_id;
      const tx = data.crypto_transfer;
      const result = await rampPaymentData.RampPaymentDB.findOne({ filter: { invoice_id: invoiceID, key: key } });
      if (!result) return res.status(200).send({ state: "failure" });
      if (tx && result.state === "pending") {
        const valid = purchaseServices.validateExpiry(result.timeout_in_sec, result.created_date);
        if (valid) {
          purchaseServices.mintNFT(result.payer_email, result.invoice_id);

          await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "completed", tx_hash: tx.tx_hash } });
        } else {
          await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
        }
      } else if (result.state === "completed") {
        return res.status(200).send({ state: "failure", message: "conflict invoice id" })
      } else {
        await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
      }

      let tx_hash = '';
      if (tx) {
        tx_hash = tx.tx_hash;
      }
      await purchaseServices.paymentNotify(invoiceID, tx_hash);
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
      const payerInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: order_id } });
      if (!payerInfo) {
        return res.status(200).send({ state: "error" })
      }
      const redirectUrl = payerInfo.user_redirect_url;

      if (payerInfo.state === "pending") {
        return res.status(200).send({ state: "pending", redirectUrl: redirectUrl })
      }

      if (payerInfo.state === "completed" && payerInfo.tx_hash) {
        return res.status(200).send({ state: "success", redirectUrl: redirectUrl })
      }

      return res.status(200).send({ state: "failure", redirectUrl: redirectUrl })
    } catch (err: any) {
      console.log("confirmpay error", err);
      return res.status(200).send({ state: "error" })
    }
  }
}

export default onrampController 