import rampModel from "../models";
import { Ramppayment } from "./onramppayment";

const RampPaymentDB = Ramppayment(rampModel.RampModel);

const rampPaymentData = {
    RampPaymentDB
}

export default rampPaymentData;