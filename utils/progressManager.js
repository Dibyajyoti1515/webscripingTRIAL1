const progressMap = new Map(); // requestId -> progress

function initProgress(requestId) {
    progressMap.set(requestId, 0);
}

function updateProgress(requestId, delta, message, emitFn) {
    const current = progressMap.get(requestId) || 0;
    const next = Math.min(current + delta, 100);

    // if (next === current) return;

    progressMap.set(requestId, next);

    emitFn(requestId, "progress", {
        message,
        progress: next,
        timestamp: Date.now()
    });
}

function completeProgress(requestId, emitFn) {
    progressMap.set(requestId, 100);

    emitFn(requestId, "completed", {
        progress: 100,
        timestamp: Date.now()
    });

    progressMap.delete(requestId);
}

module.exports = {
    initProgress,
    updateProgress,
    completeProgress
};
