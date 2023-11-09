import cryptoRampModel from "../models";
import { CryptoRamppayment } from "./cryptoramp";
import { RampUser } from "./onrampuser";
import { RampUserError } from "./onrampusererror";
import { RampUserTx } from "./onrampusertx";

const CryptoRampDB = CryptoRamppayment(cryptoRampModel.CryptoRampModel);
// const RampUserDB = RampUser(rampModel.RampUserModel);
// const RampUserErrorDB = RampUserError(rampModel.RampUserErrorModel);
// const RampUserTxDB = RampUserTx(rampModel.RampUserTxModel);

const cryptoRampData = {
    CryptoRampDB,
    // RampUserDB,
    // RampUserErrorDB,
    // RampUserTxDB
}

export default cryptoRampData;