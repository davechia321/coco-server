import PurchaseModels from "../models";
import { makeNFTpaymentDB } from "./nftPayment";

const nftPaymentDB = makeNFTpaymentDB(PurchaseModels.NFTpayment)

const purchaseDatas = {
    nftPaymentDB,
}

export default purchaseDatas;