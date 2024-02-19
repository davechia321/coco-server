import crypto from 'crypto';
import * as  Elliptic from "elliptic";
import cryptoRampData from "../data-access";
import { PaylableTokensController } from "../../blockchain/controller";
import { AlertController } from "../../user/controller";
import { addUserInternalBalance } from "../../balance/api/service";
import { AdminSettingController } from '../../admin/controller/setting';
import config from '../../../config/config.json';
import { Now } from '../../utils';

const ec = new Elliptic.ec("secp256k1");

const cryptoPurchaseService = {
  getPrice: async (cryptocurrency: string, buyAmount: number, currency: string) => {
    const minAmount = config.Min_Ramp_Buy_Amount;
    const maxAmount = config.Max_Ramp_Buy_Amount;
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
    const fiat_amount = Number((Number(Number(buyAmount * price).toFixed(0)) * (1 + exchangeFee)).toFixed(0));
    const buyMinAmount = (Number(minAmount) / Number(price)).toFixed(3);
    const buyMaxAmount = (Number(maxAmount) / Number(price)).toFixed(3);

    return { fiat_amount: fiat_amount, buyMinAmount: buyMinAmount, buyMaxAmount: buyMaxAmount }
  },

  getOrderId: () => {

    let nowTime = new Date()
    let year: any = nowTime.getFullYear() + ''
    let month: any = nowTime.getMonth() + 1
    let date: any = nowTime.getDate()
    let hour: any = nowTime.getHours()
    let minute: any = nowTime.getMinutes()
    let second: any = nowTime.getSeconds()
    let milisecond: any = nowTime.getMilliseconds();

    if (month < 10) month = '0' + month
    if (date < 10) date = '0' + date
    if (hour < 10) hour = '0' + hour
    if (minute < 10) minute = '0' + minute
    if (second < 10) second = '0' + second
    if (milisecond < 10) milisecond = '0' + milisecond

    return year + month + date + hour + minute + second + milisecond
  },

  getKey: () => {
    const key = crypto.randomBytes(20).toString('hex')
    return key;
  },

  validateExpiry: (timecount: number, created: string) => {
    const now = new Date().getTime();
    const createdDate = Number(created);
    const validtime = (now - createdDate) / 1000;
    if (validtime <= timecount) {
      return true;
    } else {
      return false;
    }
  },

  completePaymentState: async (invoiceID: string, key: string) => {
    const result = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID, key: key } });

    if (result.state !== "pending") {
      throw new Error("conflict invoice id")
    }

    const valid = cryptoPurchaseService.validateExpiry(result.timeout_in_sec, result.created_date);
    if (!valid) {
      await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
      throw new Error("invalid timeout")
    }

    await cryptoRampData.CryptoRampDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "completed" } });
  },

  addBalance: async (invoiceID: String) => {
    const payerInfo = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID } })
    if (payerInfo) {
      const currency = payerInfo.crypto_currency
      const token = await PaylableTokensController.findOne({ symbol: currency });
      console.log('add balance in cryptoramp  ::\n', [payerInfo.user_address], token.address, [payerInfo.crypto_amount]);
      await addUserInternalBalance([payerInfo.user_address], token.address, [payerInfo.crypto_amount])
    }
  },

  addAlert: async (userAddress: string, amount: number, tokenSymbol: string) => {
    await AlertController.create({
      type: "balance",
      email: "",
      address: userAddress,
      from: "admin",
      title: "Cryptocurrrency buy successed",
      content: `You bought ${Number(amount)} ${tokenSymbol} successfully`,
      created: Now(),
      status: "pending",
      deleted: false,
      collection: null,
      tokenId: null,
      img: "balance"
    })
  },

  getCustomerID: async (address: string) => {
    try {
      console.log(address);
      const userInfo = await cryptoRampData.CryptoRampUserDB.findOne({ filter: { address: address } });
      if (!!userInfo) {
        return userInfo.customer_id;
      }
      const customer_id = cryptoPurchaseService.getKey();
      await cryptoRampData.CryptoRampUserDB.create({
        address: address,
        customer_id: customer_id
      })
      return customer_id;
    } catch (err: any) {
      console.log("getCustomerID error  ::", err.message);
      return '';
    }
  }
}

export default cryptoPurchaseService