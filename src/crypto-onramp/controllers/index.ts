import axios from "axios";
import { Response, Request } from "express";
import cryptoRampData from "../data-access";
import cryptoPurchaseService from "../services";
import GasStationService from "../../gasstation/service";
import config from '../../../config.json';
import { AdminSettingController } from "../../admin/controller/setting";

const backend_baseUrl = config.BASE_BACKEND_URL;
const frontend_baseUrl = config.BASE_FRONTEND_URL;
const ramp_url = config.RAMPPAYMENT_URL;
const ramp_api = config.RAMPPAYMENT_API;
const minAmount = config.Min_Ramp_Buy_Amount;
const maxAmount = config.Max_Ramp_Buy_Amount;

const onrampController = {
  pay: async (req: any, res: Response) => {
    try {
      console.log('pay  ::', req.body, req.user)
      const { cryptocurrency, buyAmount, currency } = req.body;
      const email = req.user.email;
      const userAddress = req.user.address;
      const isMetamask = req.user.isMetamask;
      // const prices = await PaylableTokensController.getPrices(cryptocurrency || "Ethereum");
      // let price;
      // switch (currency) {
      //   case "USD":
      //     price = prices[0]?.usd;
      //     break;
      //   case "EUR":
      //     price = prices[0]?.eur;
      //     break;
      //   default:
      //     price = prices[0]?.jpy;
      //     break;
      // }
      // const exchangeFee = ((await AdminSettingController.getSetting())?.exchangeFee || 1) / 100;
      // const fiat_amount = Number((Number(Number(buyAmount * price).toFixed(0)) * (1 + exchangeFee)).toFixed(0));

      const { fiat_amount, buyMinAmount, buyMaxAmount } = await cryptoPurchaseService.getPrice(cryptocurrency, buyAmount, currency);
      console.log("fiat_amount  ::", fiat_amount)
      if (!fiat_amount || fiat_amount < minAmount || fiat_amount > maxAmount) {
        return res.status(200).send({ state: "failure", minAmount: buyMinAmount, maxAmount: buyMaxAmount })
      }

      // request data
      const reqAmount = fiat_amount * 100;
      const now = new Date().getTime();
      const orderId = cryptoPurchaseService.getOrderId();
      const key = cryptoPurchaseService.getKey();
      const customer_id = await cryptoPurchaseService.getCustomerID(userAddress);

      await cryptoRampData.CryptoRampDB.create({
        email: email,
        crypto_amount: buyAmount,
        crypto_currency: cryptocurrency,
        fiat_amount: reqAmount,
        user_address: userAddress,
        metamask: isMetamask,
        created_date: String(now),
        payment_ack_url: `${backend_baseUrl}/api/cryptoramp/checkpayment/${key}`,
        cancel_callback: `${backend_baseUrl}/api/cryptoramp/cancelpayment/${key}`,
        order_id: orderId,
        key: key,
        billing_details: {
          merchant_customer_id: customer_id,
        }
      })

      const payerInfo = await cryptoRampData.CryptoRampDB.findOne({ filter: { order_id: orderId } })
      const user_redirect_url = `${frontend_baseUrl}/check-cryptoramp/${orderId}`;

      const adminSetting = await AdminSettingController.getSetting();
      const pay_amount = Number(payerInfo.fiat_amount);
      const commitionAmount = pay_amount * Number(adminSetting.cryptoPaymentFee) / 100;

      const reqData: any = {
        fiat_amount: pay_amount + commitionAmount,
        fiat_currency: payerInfo.fiat_currency,
        payment_ack_url: payerInfo.payment_ack_url,
        cancel_callback: payerInfo.cancel_callback,
        user_redirect_url: user_redirect_url,
        timeout_in_sec: payerInfo.timeout_in_sec,
        offer_skin: payerInfo.offer_skin,
        billing_details: {
          merchant_customer_id: payerInfo.billing_details.merchant_customer_id
        }
      }

      if (!isMetamask) {
        reqData.billing_details.payer_email = payerInfo.email;
      }

      const result = await axios.post(
        ramp_url, reqData,
        { headers: { "x-xco-authorization": ramp_api } }
      )

      const invoice_id = result.data[0].invoice_id
      console.log(result.data[0]);
      if (!invoice_id) throw new Error("invalid invoice id")

      await cryptoRampData.CryptoRampDB.update({ filter: { order_id: orderId }, update: { invoice_id: invoice_id } })
      return res.status(200).send({ state: "success", redirectUrl: result.data[0].invoice_url })

    } catch (err: any) {
      console.log("pay cryptoramp error  ::", err.message)
      return res.status(200).send({ state: "error", redirectUrl: '' })
    }

  },

  checkpay: async (req: Request, res: Response) => {
    try {
      console.log('checkpay', req.body)
      const data = req.body;
      const key = req.params.reqId;
      console.log("key  ::", key);
      const invoiceID = data.invoice_id;

      const result = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID, key: key } });
      if (!result) throw new Error("invalid invoiceid");
      await cryptoPurchaseService.completePaymentState(invoiceID, key)
      if (!result.metamask) {
        await cryptoPurchaseService.addBalance(invoiceID);
        await cryptoPurchaseService.addAlert(result.user_address, result.crypto_amount, result.crypto_currency)
      } else {
        await GasStationService.addExRequest(result.user_address, result.crypto_currency, result.crypto_amount)
      }

      return res.status(200).send({ state: "success" });
    } catch (err: any) {
      console.log("checkpay error", err.message);
      return res.status(200).send({ state: "failure", message: err.message });
    }
  },

  cancelpay: async (req: Request, res: Response) => {
    try {
      console.log('cancelpay', req.body)
      const data = req.body;
      const key = req.params.reqId;
      console.log("key  ::", key);
      const invoiceID = data.invoice_id;

      const result = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID, key: key } });
      if (!result) throw new Error("invalid invoiceid");
      await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
      return res.status(200).send({ state: "success" })
    } catch (err: any) {
      console.log("cryptoramp cancelpay error  :: ", err.message);
      return res.status(200).send({ state: "failure" })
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

      if (payerInfo.state === "completed") {
        return res.status(200).send({ state: "success" })
      }

      return res.status(200).send({ state: "failure" })
    } catch (err: any) {
      console.log("confirmpay error", err.message);
      return res.status(200).send({ state: "failure" })
    }
  }

}

export default onrampController 