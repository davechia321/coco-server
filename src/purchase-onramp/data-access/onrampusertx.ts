import mongoose from "mongoose";


const RampUserTx = (rampUserTxModel: mongoose.Model<any>) => {
    return {
        create: async (data: any) => {
            const newData = new rampUserTxModel(data);
            const saveData = await newData.save();
            if (!saveData) {
                throw new Error("BillingDB Database Error");
            }
            return saveData;
        },

        findOne: async ({ filter }: any) => {
            return rampUserTxModel.findOne(filter)
        },

        find: async ({ filter }: any) => {
            return rampUserTxModel.find(filter)
        },

        update: async ({ filter, update }: any) => {
            return rampUserTxModel.findOneAndUpdate(filter, update)
        },

        remove: async ({ filter }: any) => {
            const res: any = await rampUserTxModel.deleteOne(filter);
            return { found: res.n, deleted: res.deletedCount };
        },
    }
}

export { RampUserTx };