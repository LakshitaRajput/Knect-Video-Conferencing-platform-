import "dotenv/config";
import express from "express";
import cors from "cors";
import {createServer} from "node:http";
import {Server} from "socket.io";
import mongoose from "mongoose";
import {connectToSocket} from "./controllers/socketManager.js";
import userRoutes from "./routes/users.routes.js";

const app = express();
const server = createServer(app);
const io = connectToSocket(server);

app.set("port", (process.env.PORT || 8000));
app.use(cors());
app.use(express.json({limit: "40kb"}));
app.use(express.urlencoded({limit: "40kb", extended: true}));
app.use("/api/v1/users", userRoutes);

app.get("/home", (req,res) => {
    return res.json({"hello": "world"});
});

const start = async () => {
        const mongoUri = process.env.MONGODB_URI;
        if (!mongoUri) {
            throw new Error("MONGODB_URI is not set. Add it to backend/.env or your hosting provider's environment variables.");
        }
        const connectionDb = await mongoose.connect(mongoUri);
        // await mongoose.connect("mongodb://localhost:27017/mern-chat-app");
        console.log(`Mongo connected db host: ${connectionDb.connection.host}`);
        server.listen(app.get("port"), () => {
            console.log("Server is running on port " + app.get("port"));
        });
    };
start();