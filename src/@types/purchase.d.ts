interface DataAccessParam {
  filter: any
  update?: any
}

interface NFTpaymentObject {
  date: number,
  reqID: string,
  email: string,
  userId: string,
  amount: number,
  webhookUrl: string,
  transactionId: string,
  status: string,
  html: string,
  message: string,
  txid: string,
  credit_txn:string
  redirectUrl: string
}