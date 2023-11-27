import cryptoRampModel from "../models";
import { CryptoRamppayment } from "./cryptoramp";
import { CryptoRampUser } from "./cryptorampuser";

const CryptoRampDB = CryptoRamppayment(cryptoRampModel.CryptoRampModel);
const CryptoRampUserDB = CryptoRampUser(cryptoRampModel.CryptoRampUserModel);

const cryptoRampData = {
    CryptoRampDB,
    CryptoRampUserDB
}

export default cryptoRampData;