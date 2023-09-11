import axios from "axios";
import FormData from 'form-data';
import { Response, Request } from "express";

import config from "../../../config.json";
import purchaseServices from "../services";
import purchaseDatas from "../data-access";
import { PaylableTokensController } from "../../blockchain/controller";


const purchaseController = {
  nftPayment: async (req: any, res: Response) => {
    try {
      const { userId, email, amountOfMoney, transactionId, webhookUrl, redirectUrl } = req.body;
      const paymentInfo = await purchaseServices.getTransaction(transactionId);
      const tempAmount: number = Number(amountOfMoney);
      const reqid = purchaseServices.getReqId();

      if (!!paymentInfo) {
        return res.status(409).send({
          errorCode: "transaction_id_conflict",
          message: "Conflict: TransactionId already exists"
        })
      }

      if (!tempAmount) {
        throw new Error("amountOfMoney invalid");
      }

      await purchaseDatas.nftPaymentDB.create({
        date: + new Date(),
        reqID: reqid,
        userId: userId,
        email: email,
        amount: tempAmount,
        webhookUrl: webhookUrl,
        transactionId: transactionId,
        status: "pending",
        html: "",
        message: "",
        txid: "",
        credit_txn: "",
        redirectUrl: redirectUrl
      })

      console.log('nft_payment_create::', userId, reqid);
      const tempUrl = config.BASE_FRONTEND_URL + '/create-nftpayment/';
      return res.status(200).send({ redirectUrl: tempUrl + reqid.replace(".xxxxxx", "") });
    } catch (err) {
      console.log("purchaseController/nftPayment", err.message)
      return res.status(500).send({ status: "Invalid Params" })
    }
  },

  createPayment: async (req: any, res: Response) => {
    try {
      const { reqId } = req.body
      const tempReqId = reqId + '.xxxxxx'

      const paymentInfo = await purchaseDatas.nftPaymentDB.findOne({
        filter: { reqID: tempReqId }
      })

      if (!paymentInfo || paymentInfo?.html) {
        throw new Error("Page not found.");
      }

      let priceRate = 1;
      const prices = await PaylableTokensController.findOne({
        Symbol: "USDT"
      })

      if (prices) {
        priceRate = prices.jpy / prices.usd;
      }

      const email = paymentInfo.email;
      const userId = paymentInfo.userId;
      const redirectUrl = paymentInfo.redirectUrl;
      const amount = Math.ceil(paymentInfo.amount / priceRate);
      const signTargetStr = tempReqId + userId + email + amount;
      const signature = purchaseServices.getSignature(signTargetStr);

      const form: any = new FormData();
      form.append('reqid', tempReqId);
      form.append('email', email);
      form.append('userid', userId);
      form.append('amount', amount);
      form.append('sign', signature);
      form.append('gobackurl', redirectUrl);
      form.append('callbackurl', config.BASE_BACKEND_URL + '/api/purchase/notify/');

      let result = await axios.post(config.ZAKZAKPAYMENT_URL + '/creditdeposit/', form, {
        headers: form.getHeaders()
      })

      await purchaseDatas.nftPaymentDB.update({
        filter: { reqID: tempReqId },
        update: { html: result.data },
      })

      return res.status(200).send({ state: 'success', redirectUrl: reqId });
    } catch (err) {
      console.log("purchaseController/createPayment", err.message)
      return res.status(200).send({ state: 'failure', redirectUrl: '' })
    }
  },

  paymentNotify: async (req: any, res: Response) => {
    try {
      const { reqid, status, txid, userid, credit_txn, message } = req.body
      let tempResStatus = "OK";

      if (status === 'OK') {
        await purchaseDatas.nftPaymentDB.update({
          filter: {
            reqID: reqid,
            userId: userid
          },
          update: {
            txid: txid,
            message: message,
            status: "completed",
            credit_txn: credit_txn,
          },
        })
      } else {
        await purchaseDatas.nftPaymentDB.update({
          filter: {
            reqID: reqid,
            userId: userid
          },
          update: {
            txid: txid,
            message: message,
            status: "failed",
            credit_txn: credit_txn,
          },
        })

        tempResStatus = "Failure"
      }

      await purchaseServices.paymentNotify(reqid, status)

      console.log("purchaseController/paymentNotify", tempResStatus)
      return res.status(200).send(tempResStatus)
    } catch (err) {
      const { reqid } = req.body
      await purchaseServices.paymentNotify(reqid, "system_error")
      console.log("purchaseController/paymentNotify", err.message)
      return res.status(200).send("Failure")
    }
  },

  paymentConfirm: async (req: any, res: Response) => {
    try {
      const { transactionId } = req.body
      const paymentInfo = await purchaseServices.getTransaction(transactionId)

      if (!transactionId) {
        return res.status(404).send({
          errorCode: "transaction_not_found",
          message: "Not Found: The specified transactionId does not exist"
        })
      }

      if (!paymentInfo) {
        return res.status(400).send({
          errorCode: "invalid_request_params",
          message: "Invalid request parameters"
        })
      }

      return res.status(200).send({
        status: paymentInfo.status,
        transactionId: paymentInfo.transactionId,
        timestamp: paymentInfo.updatedAt,
      })
    } catch (err) {
      console.log('purchaseController/paymentConfirm', err.message)
      return res.status(500).send({
        errorCode: "internal_server_error",
        message: "Internal server error"
      })
    }
  },

  checkPaymentPage: async (req: any, res: Response) => {
    try {
      const { reqId } = req.body
      const tempReqId = reqId + '.xxxxxx'

      let checkPage = await purchaseDatas.nftPaymentDB.findOne({
        filter: { reqID: tempReqId }
      })

      if (!checkPage || checkPage?.status !== "pending" || !checkPage?.html) {
        throw new Error("Page not found.");
      }

      return res.status(200).send({ state: 'success', html: checkPage.html })
    } catch (err) {
      console.log(err.message)
      return res.status(200).send({ state: 'failure', html: '' })
    }
  },

  confirmPaymentPage: async (req: any, res: Response) => {
    try {
      const { reqId } = req.body
      const tempReqId = reqId + '.xxxxxx'

      let tempState = "create";
      let checkPage = await purchaseDatas.nftPaymentDB.findOne({
        filter: { reqID: tempReqId }
      })

      if (!checkPage) {
        throw new Error("Page not found.");
      } else if (checkPage.status === "completed") {
        tempState = "completed";
      } else if (checkPage.status === "pending" && checkPage.html) {
        tempState = "pending";
      }

      const result = {
        state: tempState,
        amount: checkPage.amount,
        goBackUrl: checkPage.redirectUrl || '/'
      }

      return res.status(200).send(result)
    } catch (err) {
      console.log(err.message)
      return res.status(404).send()
    }
  }
}

export default purchaseController;