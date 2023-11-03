import rampModel from "../models";
import { Ramppayment } from "./onramppayment";
import { RampUser } from "./onrampuser";
import { RampUserError } from "./onrampusererror";
import { RampUserTx } from "./onrampusertx";

const RampPaymentDB = Ramppayment(rampModel.RampModel);
const RampUserDB = RampUser(rampModel.RampUserModel);
const RampUserErrorDB = RampUserError(rampModel.RampUserErrorModel);
const RampUserTxDB = RampUserTx(rampModel.RampUserTxModel);

const rampPaymentData = {
    RampPaymentDB,
    RampUserDB,
    RampUserErrorDB,
    RampUserTxDB
}

export default rampPaymentData;