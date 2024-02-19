import axios from "axios";
import FormData from 'form-data';
import { createHash } from "crypto";
import * as  Elliptic from "elliptic";

import config from "../../../config/config.json";
import purchaseDatas from "../data-access";
const ec = new Elliptic.ec("secp256k1");

const purchaseServices = {
  getReqId: () => {
    let nowTime = new Date()
    let year: any = nowTime.getFullYear() + ''
    let month: any = nowTime.getMonth() + 1
    let day: any = nowTime.getDay()
    let hour: any = nowTime.getHours()
    let minute: any = nowTime.getMinutes()
    let second: any = nowTime.getSeconds()
    let millisecond: any = nowTime.getMilliseconds()

    if (month < 10) month = '0' + month
    if (day < 10) day = '0' + day
    if (hour < 10) hour = '0' + hour
    if (minute < 10) minute = '0' + minute
    if (second < 10) second = '0' + second

    return year + month + day + hour + minute + second + millisecond + '.xxxxxx'
  },

  getSignature: (signTargetStr: string) => {
    const key = ec.keyFromPrivate(config.zakzak_pk, "hex");
    const digest256 = createHash('sha256').update(signTargetStr).digest();
    const signature = key.sign(digest256).toDER("hex");

    return signature;
  },

  getTransaction: async (transactionId: string) => {
    const paymentData = await purchaseDatas.nftPaymentDB.findOne({
      filter: { transactionId }
    })

    return paymentData
  },

  paymentNotify: async (reqID: string, status: string) => {
    try {
      const paymentInfo: NFTpaymentObject = await purchaseDatas.nftPaymentDB.findOne({
        filter: { reqID: reqID }
      })

      const form: any = new FormData();
      form.append('status', paymentInfo.status)
      form.append('transactionId', paymentInfo.transactionId)
      form.append('transactionId', paymentInfo.transactionId)

      if (status === "OK" && paymentInfo) {
        form.append('failureCode', "")
        form.append('failureReason', "")
      } else if (status === "OK") {
        form.append('failureCode', "unexpected_error")
        form.append('failureReason', "Unexpected errors occurred")
      } else if (status === "system_error") {
        form.append('failureCode', "system_error")
        form.append('failureReason', "General system error")
      } else {
        form.append('failureCode', "processing_error")
        form.append('failureReason', "Some error occurred during the payment process")
      }

      await axios.post(paymentInfo.webhookUrl, form, {
        headers: form.getHeaders()
      })

      return true
    } catch (err) {
      console.log(err.message)
      return false
    }
  }
}

export default purchaseServices