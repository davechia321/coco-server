import mongoose from "mongoose";


const CryptoRamppayment = (rampPaymentModel: mongoose.Model<any>) => {
  return {
    create: async (data: any) => {
      const newData = new rampPaymentModel(data);
      const saveData = await newData.save();
      if (!saveData) {
        throw new Error("BillingDB Database Error");
      }
      return saveData;
    },

    findOne: async ({ filter }: any) => {
      return rampPaymentModel.findOne(filter)
    },

    find: async ({ filter }: any) => {
      return rampPaymentModel.find(filter)
    },

    update: async ({ filter, update }: any) => {
      return rampPaymentModel.findOneAndUpdate(filter, update)
    },

    remove: async ({ filter }: any) => {
      const res: any = await rampPaymentModel.deleteOne(filter);
      return { found: res.n, deleted: res.deletedCount };
    },
  }
}

export { CryptoRamppayment };