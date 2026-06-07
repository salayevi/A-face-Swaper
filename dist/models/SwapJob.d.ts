import mongoose, { Document } from 'mongoose';
export type SwapJobStatus = 'pending' | 'processing' | 'done' | 'error';
export interface IFaceCustomization {
    faceIndex: number;
    photoUrl: string;
    hairColor?: string;
    eyeColor?: string;
}
export interface ISwapJob extends Document {
    userId: mongoose.Types.ObjectId;
    telegramId: number;
    templateId: mongoose.Types.ObjectId;
    templateTitle: string;
    status: SwapJobStatus;
    progress: number;
    faceCustomizations: IFaceCustomization[];
    resultImageUrl?: string;
    errorMessage?: string;
    falRequestId?: string;
    createdAt: Date;
    updatedAt: Date;
    completedAt?: Date;
}
export declare const SwapJob: mongoose.Model<ISwapJob, {}, {}, {}, mongoose.Document<unknown, {}, ISwapJob, {}, {}> & ISwapJob & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=SwapJob.d.ts.map