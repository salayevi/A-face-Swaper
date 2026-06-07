import mongoose, { Document } from 'mongoose';
export interface IReview extends Document {
    templateId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    telegramId: number;
    authorName: string;
    authorInitial: string;
    rating: number;
    comment: string;
    createdAt: Date;
}
export declare const Review: mongoose.Model<IReview, {}, {}, {}, mongoose.Document<unknown, {}, IReview, {}, {}> & IReview & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Review.d.ts.map