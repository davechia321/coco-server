import { EXRequestController } from "../controller";
import { PaylableTokensController } from "../../blockchain/controller";

const GasStationService = {
    addExRequest: async (address: string, tokenSymbol: string, amount: number) => {
        const token: any = await PaylableTokensController.findOne({ symbol: tokenSymbol });
        const acceptedToken = token.address;
        const price = token.usd;
        const decimals = token.decimals;
        console.log("ExRequest ReqData  :: ", acceptedToken, price, decimals)
        await EXRequestController.createRequest({
            userAddress: address,
            amount: amount,
            price: String(price),
            currency: 'USD',
            sessionId: '',
            acceptedToken: acceptedToken,
            tokenSymbol: tokenSymbol,
            tokenDecimals: decimals,
            isMetamask: true,
            status: "pending",
            tx: ""
        });
    }
}

export default GasStationService