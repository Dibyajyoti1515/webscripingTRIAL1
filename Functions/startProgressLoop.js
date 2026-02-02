const { emitToRequest } = require("../utils/socketManager");
const { updateProgress } = require("../utils/progressManager");

function startProgressLoop(requestId) {
    const messages = [
        "Understanding user interests...",
        "Searching relevant products...",
        "Ranking gift candidates...",
        "Evaluating best matches...",
        "Polishing recommendations..."
    ];

    let index = 0;

    const timer = setInterval(() => {
        updateProgress(
            requestId,
            0.3,
            messages[index % messages.length],
            emitToRequest
        );

        index++;
    }, 500);

    return timer;
}

module.exports = { startProgressLoop };
