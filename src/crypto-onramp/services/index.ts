import crypto from 'crypto';
import * as  Elliptic from "elliptic";
import cryptoRampData from "../data-access";
import { PaylableTokensController } from "../../blockchain/controller";
import { AlertController } from "../../user/controller";
import { addUserInternalBalance } from "../../balance/api/service";
import { Now } from '../../utils';

const ec = new Elliptic.ec("secp256k1");

const cryptoPurchaseService = {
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

  addBalance: async (invoiceID: String) => {
    const payerInfo = await cryptoRampData.CryptoRampDB.findOne({ filter: { invoice_id: invoiceID } })
    if (payerInfo) {
      const currency = payerInfo.crypto_data.currency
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
      if (userInfo) {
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