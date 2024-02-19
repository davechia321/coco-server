import axios from "axios";
import Stripe from "stripe";
import FormData from 'form-data';
import { createHash } from "crypto";
import * as  Elliptic from "elliptic";
import { Response, Request } from "express";

import setlog from "../../utils/setlog";
import config from "../../../config/config.json";
import { toChecksumAddress } from "../../utils/blockchain";
import { PaylableTokensController } from "../../blockchain/controller";
import { AdminSettingController } from "../../admin/controller/setting";
import { EXRequestController, CreditCardController, ZakZakpageController } from "../controller";

const ec = new Elliptic.ec("secp256k1");

const getReqId = () => {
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
}

const getSignature = (signTargetStr: string) => {
  const key = ec.keyFromPrivate(config.zakzak_pk, "hex");
  const digest256 = createHash('sha256').update(signTargetStr).digest();
  const signature = key.sign(digest256).toDER("hex");

  return signature;
}

const gasStation = {
  /**
   * api/newRequest(req, res) : make new request
   * req params
   * @param {Number} buyAmount - eth amount
   * @param {String} currency - JPY, USD, EUR
   * @param {String} successUrl - redirect url when payment success
   * @param {String} cancelUrl - redirect url when payment cancel
   * return session
   */
  newRequest: async (req: any, res: Response) => {
    try {
      const { buyAmount, acceptedToken, currency = "USD", email, customerId, paymentMethodId } = req.body;
      // successUrl = "http://13.230.184.227",  //frontend server address
      // cancelUrl = "http://13.230.184.227",  //fronted server address

      const userAddress = req.user.address;
      const isMetamask = req.user.isMetamask;

      // get currency price
      const prices = await PaylableTokensController.getPrices(acceptedToken || "Ethereum");
      const decimals = prices[0]?.decimals || 18;
      const tokenAddress = prices[0]?.address;
      var price, currencyType;
      switch (currency) {
        case "USD":
          price = prices[0]?.usd;
          currencyType = "usd";
          break;
        case "EUR":
          price = prices[0]?.eur;
          currencyType = "eur";
          break;
        default:
          price = prices[0]?.jpy;
          currencyType = "jpy";
          break;
      }

      const exchangeFee = ((await AdminSettingController.getSetting())?.exchangeFee || 1) / 100;

      // request data
      const amount = Number(buyAmount).toFixed(8);
      const fiatAmount = Number((Number(Number(buyAmount * price).toFixed(0)) * (1 + exchangeFee)).toFixed(0));

      // stripe session
      const stripe = new Stripe(config.STRIPEPRIVATEKEY, {
        apiVersion: "2022-11-15",
      });

      let customer;
      if (!customerId) {
        const customers = await stripe.customers.create({ name: email });
        customer = customers.id;
      } else {
        customer = customerId;
      }

      await stripe.paymentMethods.attach(paymentMethodId, { customer: customer })

      const info = await stripe.paymentMethods.retrieve(paymentMethodId);

      const paymentIntent = await stripe.paymentIntents.create({
        amount: fiatAmount,
        currency: currencyType,
        automatic_payment_methods: { enabled: true },
        payment_method: paymentMethodId,
        customer: customer
      });

      //save request data
      await EXRequestController.createRequest({
        userAddress: toChecksumAddress(req.user.address),
        amount: amount,
        price: price,
        currency: currencyType,
        sessionId: paymentIntent.id,
        acceptedToken: tokenAddress,
        tokenSymbol: acceptedToken,
        tokenDecimals: decimals,
        isMetamask: isMetamask,
        tx: ''
      });

      await CreditCardController.create({
        address: req.user.address,
        customerid: customer,
        paymentmethodid: paymentMethodId,
        last4: info.card.last4
      })

      return res.status(200).send({
        type: currencyType,
        fiatAmount: fiatAmount,
        client_secret: paymentIntent.client_secret,
      });

    } catch (error: any) {
      console.log("gasStation/newRequest", error.message);
      res.status(500).send({ error });
    }
  },

  /**
   * api/complete payment(req,res) : complete payment webhook from stripe
   * req params
   * @param {Object} rawBody
   * @param {String} tripe-signature
   * return status
   */
  completePayment: async (req: any, res: Response, buf: any) => {
    let event;
    try {
      console.log("start", req.headers["stripe-signature"]);
      const stripe = new Stripe(config.STRIPEPRIVATEKEY, {
        apiVersion: "2022-11-15",
      });
      event = stripe.webhooks.constructEvent(
        req.body,
        req.headers["stripe-signature"],
        // "whsec_005075b80305c4ef8933f614700d9cefda70e96f5711f53477320253bd17ee89"  //for local
        "whsec_ebeyENokXpPqKMOlAExRRfQpDkGjmlMi"  //for server
      );
      console.log("payment completed", event)
    } catch (error: any) {
      console.log(error)
      setlog("stripe.webhooks.constructEvent verify", error.message)
      return res.status(400).send(`Webhook Error: ${error.message}`);
    }

    if (event.type === "payment_intent.succeeded") {
      const session: any = event.data.object;
      try {
        await EXRequestController.updateRequest({
          filter: { sessionId: session.id },
          status: { status: "pending" },
        });
      } catch (error) {
        return res.status(404).send({ error, session });
      }
    }
    return res.status(200).send({ received: true });
  },

  /**
   * set admin fee
   * @param  {Number} newFee
   */
  setAdminFee: async (req: Request, res: Response) => {
    const { newFee } = req.body;
    if (newFee && Number(newFee) > 0 && Number(newFee) < 100) {
      await AdminSettingController.updateSetting({ exchangeFee: newFee });
    }
  },

  /**
   * get Exchange fee
   * @return param  {Number} ExFee
   */
  getFee: async (req: Request, res: Response) => {
    const ExFee = await AdminSettingController.getSetting();
    const currentFee = ExFee.exchangeFee;
    res.status(200).send(currentFee);
  },

  /**
   * get all requests for user
   * @return param  {[{userAddress,amount,price,currency,status,sessionId}]} requests
   */
  getRequests: async (req: any, res: Response) => {
    const userAddress = req.user.address;
    if (!userAddress) return res.status(500).send({ error: "invalid auth" });
    const requests = await EXRequestController.findRequests({
      filter: {
        userAddress: userAddress,
      },
    });
    const resData = requests.filter((request: any) => {
      return request.status != "initiate";
    });
    res.status(200).send(resData);
  },

  getCacheCard: async (req: any, res: Response) => {
    const userAddress = req.user.address;
    const cards = await CreditCardController.find({ address: userAddress });
    res.status(200).send({ card: cards });
  },

  createDeposit: async (req: any, res: Response) => {
    try {
      const userAddress = req.user.address
      const isMetamask = req.user.isMetamask
      const { buyAmount, acceptedToken, email } = req.body

      console.log(req.user)
      // get currency price
      const prices = await PaylableTokensController.getPrices(acceptedToken || "Ethereum");
      const decimals = prices[0]?.decimals || 18;
      const tokenAddress = prices[0]?.address;
      let price = prices[0]?.usd;
      let currencyType = "usd";

      // request data
      const amount = Number(buyAmount).toFixed(8);
      const exchangeFee = ((await AdminSettingController.getSetting())?.exchangeFee || 1) / 100;
      const fiatAmount = Math.ceil((buyAmount * price) / (1 - exchangeFee))

      const reqid = getReqId()
      const userid = email.split("@")[0]
      const signTargetStr = reqid + userid + email + fiatAmount
      const signature = getSignature(signTargetStr)

      const form: any = new FormData();
      form.append('reqid', reqid)
      form.append('email', email)
      form.append('userid', userid)
      form.append('amount', fiatAmount)
      form.append('sign', signature)
      form.append('gobackurl', config.BASE_FRONTEND_URL + '/search-nft/')
      form.append('callbackurl', config.BASE_BACKEND_URL + '/api/zakzak/callback-deposit/')

      let result = await axios.post(config.ZAKZAKPAYMENT_URL + '/creditdeposit/', form, {
        headers: form.getHeaders()
      })

      //save request data
      await EXRequestController.createRequest({
        userAddress: toChecksumAddress(req.user.address),
        amount: amount,
        price: price,
        currency: currencyType,
        acceptedToken: tokenAddress,
        tokenSymbol: acceptedToken,
        tokenDecimals: decimals,
        isMetamask: isMetamask,
        tx: '',

        userID: userid,
        sign: signature,
        sessionId: reqid,
        signTargetStr: signTargetStr
      })

      await ZakZakpageController.create({
        reqId: reqid,
        loadCount: 0,
        html: result.data,
        date: + new Date(),
        userAddr: req.user.email || req.user.address,
      })

      console.log('init_payment_create::', userid, reqid, signTargetStr, signature)
      return res.status(200).send({ state: "success", reqId: reqid.replace(".xxxxxx", "") }) //html: result.data,
    } catch (err) {
      console.log("gasStation/createDeposit", err.message)
      return res.status(500).send({ err })
    }
  },

  callbackDeposit: async (req: any, res: Response) => {
    try {
      const { reqid, status, txid, userid, sign, credit_txn, message } = req.body

      if (status === 'OK') {
        console.log('crypto_buy :: ')
        console.log(req.body)

        await EXRequestController.updateRequest({
          filter: { sessionId: reqid, userID: userid }, //sign: sign
          status: {
            txID: txid,
            status: "pending",
            credit_txn: credit_txn,
            message: message,
          }
        })

        let checkPage = await ZakZakpageController.findOne({
          filter: { reqId: reqid }
        })

        if (checkPage) {
          await ZakZakpageController.remove({
            filter: { reqId: reqid }
          })

          return res.status(200).send("OK")
        } else {
          throw new Error("page not found")
        }
      }
    } catch (err) {
      console.log("gasStation/callbackDeposit", err.message)
      return res.status(200).send("Failure")
    }
  },

  checkPaymentPage: async (req: any, res: Response) => {
    try {
      const { reqId } = req.body
      const tempReqId = reqId + '.xxxxxx'
      const userAddr = req.user.email || req.user.address
      const currentTime = + new Date() - 1000 * 60 * 20

      if (!reqId || !userAddr) {
        throw new Error("reqId or user address error");
      }

      let checkPage = await ZakZakpageController.findOne({
        filter: { reqId: tempReqId, userAddr: userAddr }
      })

      if (!checkPage) {
        throw new Error("Page not found.");
      }

      if (Number(checkPage?.loadCount) >= 3 || checkPage.date < currentTime) {
        await ZakZakpageController.remove({
          filter: { reqId: tempReqId, userAddr: userAddr }
        })

        throw new Error("Page not found.");
      }

      ZakZakpageController.update({
        filter: { reqId: tempReqId, userAddr: userAddr },
        update: { loadCount: Number(checkPage.loadCount) + 1 }
      })

      return res.status(200).send({ state: 'success', html: checkPage.html })
    } catch (err) {
      console.log(err.message)
      return res.status(200).send({ state: 'failure', html: '' })
    }
  }
}

export default gasStation;