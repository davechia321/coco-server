import cryptoRampModel from "../models";
import { CryptoRamppayment } from "./cryptoramp";

const CryptoRampDB = CryptoRamppayment(cryptoRampModel.CryptoRampModel);

const cryptoRampData = {
    CryptoRampDB
}

export default cryptoRampData;