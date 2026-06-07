"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.swapSingleFace = swapSingleFace;
exports.swapMultipleFaces = swapMultipleFaces;
const client_1 = require("@fal-ai/client");
const config_1 = require("../config");
client_1.fal.config({ credentials: config_1.config.falApiKey });
// Single face swap using FAL AI fal-ai/face-swap
async function swapSingleFace(input) {
    if (!config_1.config.falApiKey) {
        return mockFaceSwap(input);
    }
    try {
        const result = await client_1.fal.subscribe('fal-ai/face-swap', {
            input: {
                base_image_url: input.targetImageUrl,
                swap_image_url: input.sourceImageUrl,
            },
            logs: true,
            onQueueUpdate: (update) => {
                if (update.status === 'IN_PROGRESS') {
                    console.log('[FAL] Progress:', update.logs?.map(l => l.message).join(', '));
                }
            },
        });
        const output = result.data;
        const imageUrl = output?.image?.url || output?.images?.[0]?.url || '';
        return { imageUrl, requestId: result.requestId };
    }
    catch (err) {
        console.error('[FAL] Error:', err);
        throw new Error('FAL AI face swap failed');
    }
}
// Multiple face swap: sequentially apply each face
async function swapMultipleFaces(targetImageUrl, faces) {
    if (!config_1.config.falApiKey || faces.length === 0) {
        return mockFaceSwap({ targetImageUrl, sourceImageUrl: faces[0]?.sourceImageUrl || targetImageUrl });
    }
    let currentImageUrl = targetImageUrl;
    let lastRequestId;
    for (const face of faces) {
        const result = await swapSingleFace({
            targetImageUrl: currentImageUrl,
            sourceImageUrl: face.sourceImageUrl,
        });
        currentImageUrl = result.imageUrl;
        lastRequestId = result.requestId;
    }
    return { imageUrl: currentImageUrl, requestId: lastRequestId };
}
// Mock for development/testing
function mockFaceSwap(input) {
    console.log('[FAL] Mock mode - returning placeholder result for:', input.targetImageUrl);
    return {
        imageUrl: 'https://picsum.photos/seed/faceswap/800/600',
        requestId: `mock_${Date.now()}`,
    };
}
//# sourceMappingURL=falAI.js.map