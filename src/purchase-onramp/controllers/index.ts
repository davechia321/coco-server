import axios from "axios";
import * as  Elliptic from "elliptic";
import { Response, Request, NextFunction } from "express";
import { createHash } from "crypto";
import rampPaymentData from "../data-access";
import { resolveModuleName } from "typescript";
import config from '../../../config.json';
import purchaseServices from "../services";
import user from "../../user/controller/user";
import { resourceUsage } from "process";

const ec = new Elliptic.ec("secp256k1");
const backend_baseUrl = config.BASE_BACKEND_URL;
const frontend_baseUrl = config.BASE_FRONTEND_URL;

const onrampController = {
  pay: async (req: Request, res: Response) => {
    try {
      // console.log('pay', req.body);
      const { userId, email, amountOfMoney, transactionId, webhookUrl, redirectUrl } = req.body;
      const paymentInfo = await purchaseServices.getTransaction(transactionId);
      const tempAmount: number = Number(amountOfMoney);
      const reqid = purchaseServices.getOrderId();

      if (!!paymentInfo) {
        return res.status(409).send({
          errorCode: "transaction_id_conflict",
          message: "Conflict: TransactionId already exists"
        })
      }
      if (!tempAmount) {
        throw new Error("amountOfMoney invalid");
      }
      const reqData = {
        user_id: userId,
        payer_email: email,
        order_id: reqid,
        transaction_id: transactionId,
        fiat_amount: tempAmount,
        user_redirect_url: redirectUrl,
        webhook_url: webhookUrl
      }
      await rampPaymentData.RampPaymentDB.create(reqData);
      const tempUrl = frontend_baseUrl + '/create-ramppayment/' + reqid;
      // console.log('redirectUrl  ::', tempUrl);
      return res.status(200).send({ state: "success", redirectUrl: tempUrl });
    } catch (err: any) {
      console.log('pay error', err.message);
      return res.status(200).send({ state: "processing error" });
    }
  },

  createpay: async (req: Request, res: Response) => {
    try {
      // console.log("create pay", req.body)
      const data = req.body;
      const orderId = data.order_id;
      const now = new Date().getTime();
      const orderInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: orderId } });
      if (!orderInfo) {
        return res.status(200).send({ state: "failure" })
      }
      await rampPaymentData.RampPaymentDB.update({
        filter: { order_id: orderId },
        update: {
          created_date: String(now),
          payment_ack_url: `${backend_baseUrl}/api/purchase/checkpayment`,
          callback_url: `${backend_baseUrl}/api/purchase/checkpayment`,
          cancel_callback: `${backend_baseUrl}/api/purchase/checkpayment`,
          billing_details: {
            payer_first_name: data.payer_first_name,
            payer_last_name: data.payer_last_name,
            merchant_customer_id: orderId,
          },
          card_number: String(data.card_number),
          card_expiry_date: String(data.card_expiry_date),
          card_cvv: data.card_cvv,
          card_type: data.card_type,
          card_holder_first_name: data.payer_first_name,
          card_holder_last_name: data.payer_last_name
        }
      })

      const payerInfo = await rampPaymentData.RampPaymentDB.findOne({ filter: { order_id: orderId } });

      const user_redirect_url = payerInfo.user_redirect_url;
      const card_expiry_date = purchaseServices.getExpiryDate(payerInfo.card_expiry_date);

      const reqData = {
        fiat_amount: Number(payerInfo.fiat_amount),
        fiat_currency: payerInfo.fiat_currency,
        payment_ack_url: payerInfo.payment_ack_url,
        user_redirect_url: payerInfo.user_redirect_url,
        callback_url: payerInfo.callback_url,
        cancel_callback: payerInfo.cancel_callback,
        timeout_in_sec: payerInfo.timeout_in_sec,
        offer_skin: payerInfo.offer_skin,
        billing_details: {
          payer_email: payerInfo.payer_email,
          payer_first_name: data.payer_first_name,
          payer_last_name: data.payer_last_name,
          merchant_customer_id: payerInfo.billing_details.merchant_customer_id
        },
        card_number: String(data.card_number),
        card_expiry_date: card_expiry_date,
        card_cvv: data.card_cvv,
        card_type: data.card_type,
        card_holder_first_name: payerInfo.billing_details.payer_first_name,
        card_holder_last_name: payerInfo.billing_details.payer_last_name,
        crypto_data: {
          currency: payerInfo.crypto_data.currency,
          address: payerInfo.crypto_data.address
        }
      }
      // console.log(reqData);
      const result = await axios.post(
        'https://stage-api.onramp.ltd/exchange/fiat/crypto/invoice/new',
        reqData,
        {
          headers: { "x-xco-authorization": "Bearer 3dff8377-e92b-4f66-9d91-3f6042d57aae" }
        })
      const invoice_id = result.data[0].invoice_id
      console.log(result.data[0]);

      if (invoice_id) {
        await rampPaymentData.RampPaymentDB.update({ filter: { order_id: orderId }, update: { invoice_id: invoice_id } })
        return res.status(200).send({ state: "success", redirectUrl: result.data[0].invoice_url })
      } else {
        return res.status(200).send({ state: 'failure', redirectUrl: '' })
      }
    } catch (err) {
      console.log(err)
      return res.status(200).send({ state: "failure", redirectUrl: '' })
    }
  },

  cancelpay: async (req: Request, res: Response) => {
    try {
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
      console.log(err)
      return res.status(200).send({ state: "failure", redirectUrl: '' })
    }
  },

  checkpay: async (req: Request, res: Response) => {
    // console.log('checkpay', req.body)
    const data = req.body;
    const invoiceID = data.invoice_id;
    const tx = data.crypto_transfer;
    const result = await rampPaymentData.RampPaymentDB.findOne({ filter: { invoice_id: invoiceID } });
    if (tx && result) {
      const valid = purchaseServices.validateExpiry(result.timeout_in_sec, result.created_date);
      if (valid) {
        await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID }, update: { state: "completed", tx_hash: tx.tx_hash } });
      } else {
        await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID }, update: { state: "failed" } })
      }
    } else if (result) {
      await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID }, update: { state: "failed" } })
    }
    await purchaseServices.paymentNotify(invoiceID, tx);
    return res.status(200).send(true);
  }
}

export default onrampController 