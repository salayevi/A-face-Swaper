import mongoose, { Document } from 'mongoose';
export interface ITemplate extends Document {
    title: string;
    categoryId: mongoose.Types.ObjectId;
    categorySlug: string;
    imageUrl: string;
    thumbnailColor: string;
    faceCount: number;
    isPremium: boolean;
    hairColorOptions: string[];
    eyeColorOptions: string[];
    rating: number;
    reviewCount: number;
    swapCount: number;
    isVisible: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Template: mongoose.Model<ITemplate, {}, {}, {}, mongoose.Document<unknown, {}, ITemplate, {}, {}> & ITemplate & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=Template.d.ts.map