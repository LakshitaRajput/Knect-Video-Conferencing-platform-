import {Server} from "socket.io";

let connections = {}
let messages = {}
let timeOnline = {}

export const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true,   
        }
    });

    io.on("connection", (socket) => {
        console.log("New client connected: " + socket.id);
        // connections[socket.id] = socket;
        // timeOnline[socket.id] = new Date();
        socket.on("join-call", (path) => {
            if(connections[path] === undefined) {
                connections[path] = [];
            }
            connections[path].push(socket.id);

            timeOnline[socket.id] = new Date();
            // connection[path].foreach((id) => {
            //     io.to(id).emit("usr-joined", socket-id);
            // })
            for(let a=0; a<connections[path].length; a++){
                io.to(connections[path][a]).emit("user-joined", socket.id, connections[path]);
            }
            if(messages[path] !== undefined){
                for(let a=0; a<messages[path].length; a++){
                    io.to(socket.id).emit("chat-message", messages[path][a]['data'], messages[path][a]['sender'], messages[path][a]['socket-id-sender']);
                }
            }
        })

        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        })
    
        socket.on("chat-message", (data, sender) => {
            const matchingRoom = Object.keys(connections).find(key =>connections[key].includes(socket.id));  
            // Check whether the socket belongs to a room
            if (!matchingRoom) {
                return;
            }
            // Initialize messages array if it doesn't exist
            if (!messages[matchingRoom]) {
                messages[matchingRoom] = [];
            }
            // Store the message
            messages[matchingRoom].push({data, sender, "socket-id-sender": socket.id});
            console.log("Message received from sender " + sender + " in room " + matchingRoom + ": " +  data);   
            // Broadcast message to everyone in the room
            connections[matchingRoom].forEach((socketId) => {
                io.to(socketId).emit("chat-message", data, sender, socket.id);
            });
        });
        socket.on("disconnect", () => {
            const path = Object.keys(connections).find(key =>
                connections[key].includes(socket.id)
            );
            if (path) {
                // Notify other users in the room
                connections[path].forEach(id => {
                    if (id !== socket.id) {
                        io.to(id).emit("user-left", socket.id);
                    }
                });
            }
            // Remove disconnected socket
            connections[path] = connections[path].filter(
                id => id !== socket.id
            );
            // Delete room if empty
            if (connections[path].length === 0) {
                delete connections[path];
            }
        })

        // Remove online-time record
        delete timeOnline[socket.id];
    });
    
    return io;
}