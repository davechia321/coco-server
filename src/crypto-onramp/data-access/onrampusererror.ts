import mongoose from "mongoose";


const RampUserError = (rampUserErrorModel: mongoose.Model<any>) => {
    return {
        create: async (data: any) => {
            const newData = new rampUserErrorModel(data);
            const saveData = await newData.save();
            if (!saveData) {
                throw new Error("BillingDB Database Error");
            }
            return saveData;
        },

        findOne: async ({ filter }: any) => {
            return rampUserErrorModel.findOne(filter)
        },

        find: async ({ filter }: any) => {
            return rampUserErrorModel.find(filter)
        },

        update: async ({ filter, update }: any) => {
            return rampUserErrorModel.findOneAndUpdate(filter, update)
        },

        remove: async ({ filter }: any) => {
            const res: any = await rampUserErrorModel.deleteOne(filter);
            return { found: res.n, deleted: res.deletedCount };
        },
    }
}

export { RampUserError };