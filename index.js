const express = require("express");
const cors = require("cors");
const axios = require("axios");
const dotenv = require("dotenv");
const http = require("http");
const { Server } = require("socket.io");

const { initSocket, registerUser, removeUser } = require("./utils/socketManager");

const instaDataScraper = require("./routes/instaDataScraper");
const datax = require("./routes/dataX");
const colorTester = require("./routes/colorsTester");
const amazonScraper = require("./routes/amazonScrape");

require("./db/mongo");

dotenv.config();

const PORT = 3000;
const app = express();

app.use(cors());
app.use(express.json());

app.use("/", instaDataScraper);
app.use("/", colorTester);
app.use("/", amazonScraper);
app.use("/", datax);

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

initSocket(io);

io.on("connection", (socket) => {
    console.log("🟢 Socket connected:", socket.id);

    socket.on("register", (requestId) => {
        registerUser(requestId, socket.id);
    });

    socket.on("disconnect", () => {
        removeUser(socket.id);
    });
});


server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

