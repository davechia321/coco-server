import rampPaymentData from "../data-access";
import axios from "axios";
import { ethers } from "ethers";
import { create } from "domain";
import crypto from 'crypto';
import * as  Elliptic from "elliptic";
import FormData from "form-data";
import config from "../../../config.json";
import { getNFTContract, getNFT_URIContract, getNFTsigner, provider } from "../../blockchain/contracts";
import BlockchainService from "../../blockchain/services";
import { getIdByHash, ZeroAddress } from "../../utils/blockchain";
import { Now, addToIpfs, getValidHttpUrl } from "../../utils";
import { network } from "../../blockchain/contracts/providers";
import { UserController } from "../../user/controller";
import cryptoPurchaseService from "../../crypto-onramp/services";


const ec = new Elliptic.ec("secp256k1");

const PaymentNFTMintContractAddress = config.PaymentNFTMintContractAddress;
const purchaseServices = {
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

  getExpiryDate: (expiry_date: String) => {

    const day = new Date(Number(expiry_date));
    let year: any = day.getFullYear()
    let month: any = day.getMonth() + 1;
    let date: any = day.getDate();
    if (month < 10) month = '0' + month;
    if (date < 10) date = '0' + date;
    const result = `${year}-${month}-${date}`;

    return result;
  },
  // getSignature: (signTargetStr: string) => {
  //   const key = ec.keyFromPrivate(config.zakzak_pk, "hex");
  //   const digest256 = createHash('sha256').update(signTargetStr).digest();
  //   const signature = key.sign(digest256).toDER("hex");

  //   return signature;
  // },

  getTransaction: async (transactionId: string) => {
    const paymentData = await rampPaymentData.RampPaymentDB.findOne({
      filter: { transaction_id: transactionId }
    })

    return paymentData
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

  updataPaymentState: async (invoiceID: string, key: string) => {
    const result = await rampPaymentData.RampPaymentDB.findOne({ filter: { invoice_id: invoiceID, key: key } });

    if (result.state === "pending") {
      const valid = purchaseServices.validateExpiry(result.timeout_in_sec, result.created_date);
      if (valid) {
        purchaseServices.mintNFT(result.payer_email, result.invoice_id);
        await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "completed" } });
      } else {
        await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
      }
    } else if (result.state === "completed") {
      throw new Error("conflict invoice id")
    } else {
      await rampPaymentData.RampPaymentDB.update({ filter: { invoice_id: invoiceID, key: key }, update: { state: "failed" } })
    }
  },

  paymentNotify: async (invoiceID: string, tx: string) => {
    try {
      const paymentInfo = await rampPaymentData.RampPaymentDB.findOne({
        filter: { invoice_id: invoiceID }
      })

      const form: any = new FormData();
      form.append('status', paymentInfo.state)
      form.append('transactionId', paymentInfo.transaction_id)

      if (tx && paymentInfo) {
        // console.log('tx and paymentInfo')
        form.append('failureCode', "")
        form.append('failureReason', "")
      } else if (tx) {
        // console.log("tx")
        form.append('failureCode', "unexpected_error")
        form.append('failureReason', "Unexpected errors occurred")
      } else {
        // console.log("paymentInfo")
        form.append('failureCode', "processing_error")
        form.append('failureReason', "Some error occurred during the payment process")
      }
      // console.log("formdata", form)
      await axios.post(paymentInfo.webhook_url, form, {
        headers: form.getHeaders()
      })

      return true
    } catch (err) {
      console.log(err.message)
      return false
    }
  },

  getCustomerID: async (address: string) => {
    try {
      // const userInfo = await cryptoRampData.CryptoRampUserDB.findOne({ filter: { address: address } });
      // if (userInfo) {
      //   return userInfo.customer_id;
      // }
      // const customer_id = purchaseServices.getKey();
      // await cryptoRampData.CryptoRampUserDB.create({
      //   address: address,
      //   customer_id: customer_id
      // })
      const customer_id = await cryptoPurchaseService.getCustomerID(address);
      return customer_id;
    } catch (err: any) {
      console.log("getCustomerID error  ::", err.message);
      return '';
    }
  },

  getUserWallet: async (email: string) => {
    const payerInfo = await rampPaymentData.RampUserDB.findOne({ filter: { email: email } });
    const userInfo: any = await UserController.find({ filter: { email: email } });
    if (payerInfo) {
      return payerInfo.address
    } else if (!!userInfo) {
      return userInfo[0].address
    } else {
      const wallet = ethers.Wallet.createRandom();
      const address = wallet.address;
      const privateKey = wallet.privateKey;

      await rampPaymentData.RampUserDB.create({
        email: email,
        address: address,
        privateKey: privateKey
      })
      return address
    }
  },

  mintNFT: async (email: string, invoiceID: string) => {
    try {
      const userWallet = await purchaseServices.getUserWallet(email);
      const nftContract = getNFT_URIContract(PaymentNFTMintContractAddress);
      const signer = await getNFTsigner();
      console.log(userWallet, invoiceID)
      var tx = await nftContract.connect(signer).mintTo(userWallet, invoiceID);
      await tx.wait();

      const imgHash = config.NFTimage
      const name = config.NFTname;
      const collection = config.NFTcollection;
      const attributes = [{ "key": "Invoice", "value": `${invoiceID}` }];

      const metadata = {
        name: name,
        collection: collection,
        description: "",
        external_url: "",
        image: imgHash,
        attributes: attributes
      }
      const metaHash = await addToIpfs(JSON.stringify(metadata)) as string;
      const tokenUrl = getValidHttpUrl(metaHash)?.replace("ipfs.babylonswap.finance", "ipfs.idealbridgex.com")
      let id = getIdByHash(metaHash)
      id = ethers.BigNumber.from("0x" + id).toString()

      const metaData = {
        nftCollection: collection,
        id: id,
        metaHash: tokenUrl,
        reacts: [],
        views: 0,
        favs: 0,
        name: name,
        description: "",
        image: imgHash,
        coverImage: imgHash,
        externalSite: "",
        attributes: attributes,
        updatedBlockNum: 0,
        error: "",
        network: network
      }
      const item = {
        nftCollection: collection,
        id: id,
        owner: userWallet,
        creator: userWallet,
        pick: false,
        hide: false,
        onChain: false
      }
      const marketData = {
        nftCollection: collection,
        id: id,
        acceptedToken: "ETH",
        price: 0,
        saleType: "",
        owner: userWallet,
        multiple: false,
        expiredTime: 0,
        isDigital: true,
        isCopyright: true,
        isRight: true,
        updatedBlockNum: 0,
      }
      const orderBook = {
        nftCollection: collection,
        id: id,
        type: "",
        acceptedToken: "ETH",
        price: 0,
        owner: userWallet,
        bidders: [],
        startTime: 0,
        endTime: 0,
        created: Now(),
        updatedBlockNum: 0,
      }
      const nftActive = {
        nftCollection: collection,
        tokenid: id,
        type: "Created",
        params: [
          {
            type: "from",
            value: ZeroAddress
          },
          {
            type: "to",
            value: userWallet
          },
          {
            type: "created",
            value: Now()
          }
        ],
        check: false,
        txHash: tokenUrl,
        created: Now()
      }
      await BlockchainService.lazyMintCreate(metaData, item, marketData, orderBook, nftActive);

      await rampPaymentData.RampUserTxDB.create({
        email: email,
        address: userWallet,
        invoice_id: invoiceID,
        tx_hash: tx.hash
      })
      return {
        state: "success",
        data: tx.hash
      };
    } catch (err: any) {
      console.log("mintNFT error  ::", err.message)
      await rampPaymentData.RampUserErrorDB.create({
        email: email,
        invoice_id: invoiceID,
        error: err.message
      })
      return {
        state: "error",
        data: "error"
      }
    }
  },

  // createCollection: async (address: string) => {
  //   const name = "PaymentNFT";
  //   const privateKey = "admin";
  //   const { gasPrice, gasFee } = await nftContractGasEstimate({ privateKey: privateKey, name: name });
  //   await GasController.create({
  //     gasPrice: gasPrice,
  //     collectionGas: gasFee,
  //     chainId: supportChainId,
  //     lasttime: Now()
  //   })
  //   const contract = await nftContractDeploy({ privateKey: privateKey, name: name });
  //   const caAddress = contract?.address;
  //   if (!contract) return { state: "error", message: "deploy error" }
  //   const newCollectionData: Collection = {
  //     address: caAddress,
  //     owner: address,
  //     isLazyMint: false,
  //     fee: 0.5,
  //     pick: false,
  //     error: '',
  //     category: [],
  //     url: "",
  //     metadata: {
  //       name: name,
  //       description: "",
  //       image: "",
  //       coverImage: "",
  //       links: [
  //         {
  //           name: "website",
  //           link: "",
  //         },
  //         {
  //           name: "twitter",
  //           link: ""
  //         },
  //         {
  //           name: "discord",
  //           link: ""
  //         },
  //         {
  //           name: "instagram",
  //           link: ""
  //         },
  //       ]
  //     },
  //     created: Now(),
  //     items: 0,
  //     owners: 0,
  //     volume: 0,
  //     volumeJpy: 0,
  //     floor: 0,
  //     bestoffer: 0,
  //   };
  //   await CollectionsController.create(newCollectionData);
  //   await CollectionCacheController.create({
  //     address: caAddress,
  //     items: 0,
  //     owners: 0,
  //     volume: 0,
  //     volumeJpy: 0,
  //     floor: 0,
  //     bestoffer: 0,
  //   })
  //   nftEventHandler(caAddress);
  // },

  // getCollection: async (name: string) => {
  //   const collection = await CollectionsController.findName(name);
  //   return collection;
  // }
}
export default purchaseServices