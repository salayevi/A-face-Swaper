import { Request, Response, NextFunction } from 'express';
import { IUser } from '../models/User';
export interface AuthRequest extends Request {
    user?: IUser;
    telegramId?: number;
    isAdmin?: boolean;
}
export declare function verifyTelegramInitData(initData: string): Record<string, string> | null;
export declare function tmaAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void>;
export declare function adminAuth(req: AuthRequest, res: Response, next: NextFunction): void;
//# sourceMappingURL=auth.d.ts.map