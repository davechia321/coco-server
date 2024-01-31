import mongoose from "mongoose";


const CryptoRampUser = (rampPaymentUserModel: mongoose.Model<any>) => {
    return {
        create: async (data: any) => {
            const newData = new rampPaymentUserModel(data);
            const saveData = await newData.save();
            if (!saveData) {
                throw new Error("BillingDB Database Error");
            }
            return saveData;
        },

        findOne: async ({ filter }: any) => {
            return rampPaymentUserModel.findOne(filter)
        },

        find: async ({ filter }: any) => {
            return rampPaymentUserModel.find(filter)
        },

        update: async ({ filter, update }: any) => {
            return rampPaymentUserModel.findOneAndUpdate(filter, update)
        },

        remove: async ({ filter }: any) => {
            const res: any = await rampPaymentUserModel.deleteOne(filter);
            return { found: res.n, deleted: res.deletedCount };
        },
    }
}

export { CryptoRampUser };