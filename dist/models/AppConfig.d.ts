import mongoose, { Document } from 'mongoose';
export type BotMode = 'A' | 'B' | 'C';
export interface IAIProvider {
    id: string;
    name: string;
    description: string;
    enabled: boolean;
    apiKey: string;
    icon: string;
}
export interface IAppConfig extends Document {
    botMode: BotMode;
    creditPerSwap: number;
    creditPackagePrice: number;
    premiumTemplatePrice: number;
    aiProviders: IAIProvider[];
    updatedAt: Date;
}
export declare const AppConfig: mongoose.Model<IAppConfig, {}, {}, {}, mongoose.Document<unknown, {}, IAppConfig, {}, {}> & IAppConfig & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=AppConfig.d.ts.map