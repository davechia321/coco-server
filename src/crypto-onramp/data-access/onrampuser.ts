import mongoose from "mongoose";


const RampUser = (rampUserModel: mongoose.Model<any>) => {
    return {
        create: async (data: any) => {
            const newData = new rampUserModel(data);
            const saveData = await newData.save();
            if (!saveData) {
                throw new Error("BillingDB Database Error");
            }
            return saveData;
        },

        findOne: async ({ filter }: any) => {
            return rampUserModel.findOne(filter)
        },

        find: async ({ filter }: any) => {
            return rampUserModel.find(filter)
        },

        update: async ({ filter, update }: any) => {
            return rampUserModel.findOneAndUpdate(filter, update)
        },

        remove: async ({ filter }: any) => {
            const res: any = await rampUserModel.deleteOne(filter);
            return { found: res.n, deleted: res.deletedCount };
        },
    }
}

export { RampUser };