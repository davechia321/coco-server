import mongoose from "mongoose";

const makeNFTpaymentDB = (NFTpaymentModel: mongoose.Model<any>) => {
  return {
    create: async (data: NFTpaymentObject) => {
      const newData = new NFTpaymentModel(data);
      const saveData = await newData.save();
      if (!saveData) {
        throw new Error("UserDB Database Error");
      }
      return saveData;
    },

    findOne: async ({ filter }: DataAccessParam) => {
      return NFTpaymentModel.findOne(filter)
    },

    find: async ({ filter }: DataAccessParam) => {
      return NFTpaymentModel.find(filter)
    },

    update: async ({ filter, update }: DataAccessParam) => {
      return NFTpaymentModel.findOneAndUpdate(filter, update)
    },

    remove: async ({ filter }: DataAccessParam) => {
      const res: any = await NFTpaymentModel.deleteOne(filter);
      return { found: res.n, deleted: res.deletedCount };
    },
  }
}

export { makeNFTpaymentDB };