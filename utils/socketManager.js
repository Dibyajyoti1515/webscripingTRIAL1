const socketMap = new Map(); // userId -> socketId

let io = null;

function initSocket(socketIO) {
    io = socketIO;
    console.log("Socket Manager ready");
}

function registerUser(userId, socketId) {
    socketMap.set(userId, socketId);
    console.log(`User ${userId} registered to socket ${socketId}`);
}

function removeUser(socketId) {
    for (const [userId, sId] of socketMap.entries()) {
        if (sId === socketId) {
            socketMap.delete(userId);
            console.log(`User ${userId} disconnected`);
            break;
        }
    }
}

function emitToRequest(userId, event, payload) {
    if (!io) return;

    const socketId = socketMap.get(userId);
    if (!socketId) return;

    io.to(socketId).emit(event, payload);
}

module.exports = {
    initSocket,
    registerUser,
    removeUser,
    emitToRequest
};


