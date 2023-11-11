import rampPaymentData from "../data-access";
import axios from "axios";
import { ethers } from "ethers";
import { create } from "domain";
import crypto from 'crypto';
import * as  Elliptic from "elliptic";
import FormData from "form-data";
import config from "../../../config.json";
import { getNFTContract, getNFT_URIContract, getNFTsigner, provider } from "../../blockchain/contracts";
import cryptoRampData from "../data-access";
import { PaylableTokensController } from "../../blockchain/controller";
import { UserController } from "../../user/controller";
import { addUserInternalBalance } from "../../balance/api/service";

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

  getKey: async () => {
    const key = crypto.randomBytes(20).toString('hex')
    return key;
  },

  // getExpiryDate: (expiry_date: String) => {

  //   const day = new Date(Number(expiry_date));
  //   let year: any = day.getFullYear()
  //   let month: any = day.getMonth() + 1;
  //   let date: any = day.getDate();
  //   if (month < 10) month = '0' + month;
  //   if (date < 10) date = '0' + date;
  //   const result = `${year}-${month}-${date}`;

  //   return result;
  // },
  // getSignature: (signTargetStr: string) => {
  //   const key = ec.keyFromPrivate(config.zakzak_pk, "hex");
  //   const digest256 = createHash('sha256').update(signTargetStr).digest();
  //   const signature = key.sign(digest256).toDER("hex");

  //   return signature;
  // },

  // getTransaction: async (transactionId: string) => {
  //   const paymentData = await rampPaymentData.RampPaymentDB.findOne({
  //     filter: { transaction_id: transactionId }
  //   })

  //   return paymentData
  // },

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
  }
}

// paymentNotify: async (invoiceID: string, tx: string) => {
//   try {
//     const paymentInfo = await rampPaymentData.RampPaymentDB.findOne({
//       filter: { invoice_id: invoiceID }
//     })

//     const form: any = new FormData();
//     form.append('status', paymentInfo.state)
//     form.append('transactionId', paymentInfo.transaction_id)

//     if (tx && paymentInfo) {
//       // console.log('tx and paymentInfo')
//       form.append('failureCode', "")
//       form.append('failureReason', "")
//     } else if (tx) {
//       // console.log("tx")
//       form.append('failureCode', "unexpected_error")
//       form.append('failureReason', "Unexpected errors occurred")
//     } else {
//       // console.log("paymentInfo")
//       form.append('failureCode', "processing_error")
//       form.append('failureReason', "Some error occurred during the payment process")
//     }
//     // console.log("formdata", form)
//     await axios.post(paymentInfo.webhook_url, form, {
//       headers: form.getHeaders()
//     })

//     return true
//   } catch (err) {
//     console.log(err.message)
//     return false
//   }
// },

// getUserWallet: async (email: string) => {
//   const payerInfo = await rampPaymentData.RampUserDB.findOne({ filter: { email: email } });
//   if (payerInfo) {
//     return payerInfo.address
//   } else {
//     const wallet = ethers.Wallet.createRandom();
//     const address = wallet.address;
//     const privateKey = wallet.privateKey;

//     await rampPaymentData.RampUserDB.create({
//       email: email,
//       address: address,
//       privateKey: privateKey
//     })
//     return address
//   }
// },

// mintNFT: async (email: string, invoiceID: string) => {
//   try {
//     const userWallet = await purchaseServices.getUserWallet(email);
//     const nftContract = getNFT_URIContract(paymentCollection);
//     const signer = await getNFTsigner();
//     console.log(userWallet, invoiceID)
//     var tx = await nftContract.connect(signer).mintTo(userWallet, invoiceID);
//     await tx.wait();
//     await rampPaymentData.RampUserTxDB.create({
//       email: email,
//       address: userWallet,
//       invoice_id: invoiceID,
//       tx_hash: tx.hash
//     })
//     return {
//       state: "success",
//       data: tx.hash
//     };
//   } catch (err: any) {
//     console.log("mintNFT error  ::", err.message)
//     await rampPaymentData.RampUserErrorDB.create({
//       email: email,
//       invoice_id: invoiceID,
//       error: err.message
//     })
//     return {
//       state: "error",
//       data: "error"
//     }
//   }
// }

export default cryptoPurchaseService