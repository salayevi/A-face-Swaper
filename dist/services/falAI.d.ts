export interface FaceSwapInput {
    targetImageUrl: string;
    sourceImageUrl: string;
}
export interface FaceSwapResult {
    imageUrl: string;
    requestId?: string;
}
export declare function swapSingleFace(input: FaceSwapInput): Promise<FaceSwapResult>;
export declare function swapMultipleFaces(targetImageUrl: string, faces: Array<{
    sourceImageUrl: string;
}>): Promise<FaceSwapResult>;
//# sourceMappingURL=falAI.d.ts.map