import mongoose, { Document } from 'mongoose';
export interface IUser extends Document {
    telegramId: number;
    username?: string;
    firstName: string;
    lastName?: string;
    photoUrl?: string;
    languageCode?: string;
    isPremium: boolean;
    credits: number;
    totalSwaps: number;
    lastSeen: Date;
    createdAt: Date;
    updatedAt: Date;
    isActive: boolean;
    sessionData: {
        currentPage?: string;
        enteredAt?: Date;
        exitedAt?: Date;
    };
}
export declare const User: mongoose.Model<IUser, {}, {}, {}, mongoose.Document<unknown, {}, IUser, {}, {}> & IUser & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=User.d.ts.map