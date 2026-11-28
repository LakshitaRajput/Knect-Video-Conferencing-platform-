import React, { useRef, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom';
import { Badge, Button, IconButton, TextField } from '@mui/material';
import { io } from 'socket.io-client';
import styles from "../styles/videoComponent.module.css";
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ScreenShareIcon from '@mui/icons-material/ScreenShare'; 
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare'; 
import ChatIcon from '@mui/icons-material/Chat';
import server from '../environment';

const server_url = server;

const peerConfigConnections = {
        "iceServers" : [
            {"urls": "stun:stun.l.google.com:19302"}
        ]
}

export default function VideoMeetComponent() {
        let socketRef = useRef();
        let socketIdRef = useRef();
        const connections = useRef({});
        const pendingIceCandidates = useRef({});

        let localVideoRef = useRef();

        let [videoAvailable, setVideoAvailable] = useState(true);
        let [audioAvailable, setAudioAvailable] = useState(true);

        let [video, setVideo] = useState([]);
        let[audio, setAudio] = useState();

        let [screen, setScreen] = useState();

        let [showModal, setModal] = useState(true);

        let [screenAvailable, setScreenAvailable] = useState();

        let [messages, setMessages] = useState([]);

        let [message, setMessage] = useState("");  
        
        let [newMessages, setNewMessages] = useState(0);

        let [askForUsername, setAskForUsername] = useState(true);

        let [username, setUsername] = useState("");

        const videoRef = useRef([])

        let [videos, setVideos] = useState([])

        const getPermissions = async() => {
            try{
                setScreenAvailable(Boolean(
                    navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia
                ));

                const videoPermission = await navigator.mediaDevices.getUserMedia({video : true});

                if(videoPermission){
                    setVideoAvailable(true);
                }
                else{
                    setVideoAvailable(false);
                }

                const audioPermission = await navigator.mediaDevices.getUserMedia({audio : true});

                if(audioPermission){
                    setAudioAvailable(true);
                }
                else{
                    setAudioAvailable(false);
                }

                if(videoAvailable || audioAvailable){
                    const userMediaStream = await navigator.mediaDevices.getUserMedia({video : videoAvailable, audio : audioAvailable});
                    if(userMediaStream){
                        window.localStream = userMediaStream;
                        if(localVideoRef.current){
                            localVideoRef.current.srcObject = userMediaStream;
                        }
                    }
                }
            }catch(err){
                console.log(err);
            }
        }

        useEffect(() => {
            getPermissions();
        }, [])

        const replaceOutgoingTracks = async (stream, removeMissingTracks = true) => {
            const tracksByKind = {
                audio: stream.getAudioTracks()[0] || null,
                video: stream.getVideoTracks()[0] || null
            };

            await Promise.all(Object.entries(connections.current).map(async ([peerId, connection]) => {
                for (const kind of ["audio", "video"]) {
                    const transceiver = connection.getTransceivers().find(
                        (item) => item.receiver.track.kind === kind
                    );
                    const track = tracksByKind[kind];

                    if (transceiver && (track || removeMissingTracks)) {
                        await transceiver.sender.replaceTrack(track);
                    } else if (track) {
                        console.error(`Missing ${kind} sender for peer ${peerId}`);
                    }
                }
            }));
        };

        let getUserMediaSuccess = async (stream) => {
            const previousStream = window.localStream;
            await replaceOutgoingTracks(stream);
            window.localStream = stream;
            if (localVideoRef.current) {
                localVideoRef.current.srcObject = stream;
            }
            if (previousStream && previousStream !== stream) {
                previousStream.getTracks().forEach((track) => track.stop());
            }
            stream.getTracks().forEach(track => track.onended = () => {
                setVideo(false)
                setAudio(false);

                try{
                    let tracks = localVideoRef.current.srcObject.getTracks()
                    tracks.forEach(track => track.stop())
                }catch(e) { console.log(e)}

                let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
                window.localStream = blackSilence();
                localVideoRef.current.srcObject = window.localStream;

            })
        }

        let silence = () => {
            let ctx = new AudioContext()
            let oscillator = ctx.createOscillator();

            let dst = oscillator.connect(ctx.createMediaStreamDestination());

            oscillator.start();
            ctx.resume()
            return Object.assign(dst.stream.getAudioTracks()[0], {enabled: false})
        }

        let black = ({width = 640, height = 480} = {}) => {
            let canvas = Object.assign(document.createElement("canvas"), {width, height});
            canvas.getContext('2d').fillRect(0, 0, width, height);
            let stream = canvas.captureStream();
            return Object.assign(stream.getVideoTracks()[0], {enabled: false})
        }

        let getUserMedia = () => {

            if((video && videoAvailable) || (audio && audioAvailable)){
                navigator.mediaDevices.getUserMedia({
                    video: video && videoAvailable,
                    audio: audio && audioAvailable
                })
                .then(getUserMediaSuccess)
                .catch((e) => console.log(e))
            }else{
                getUserMediaSuccess(new MediaStream()).catch((e) => console.error(e));
            }
        }

        useEffect(() => {
            if(video !== undefined && audio !== undefined){
                getUserMedia();
            }
        }, [audio, video])

        const flushPendingIceCandidates = async (peerId, connection) => {
            const candidates = pendingIceCandidates.current[peerId] || [];
            delete pendingIceCandidates.current[peerId];

            for (const candidate of candidates) {
                await connection.addIceCandidate(new RTCIceCandidate(candidate));
            }
        };

        let gotMessageFromServer = async (fromId, message) => {
            const signal = JSON.parse(message);
            const connection = connections.current[fromId];

            if (!connection || fromId === socketIdRef.current) {
                return;
            }

            try {
                if (signal.sdp) {
                    await connection.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                    await flushPendingIceCandidates(fromId, connection);

                    if (signal.sdp.type === "offer") {
                        const answer = await connection.createAnswer();
                        await connection.setLocalDescription(answer);
                        socketRef.current.emit(
                            "signal",
                            fromId,
                            JSON.stringify({sdp: connection.localDescription})
                        );
                    }
                }

                if (signal.ice) {
                    if (connection.remoteDescription) {
                        await connection.addIceCandidate(new RTCIceCandidate(signal.ice));
                    } else {
                        pendingIceCandidates.current[fromId] =
                            pendingIceCandidates.current[fromId] || [];
                        pendingIceCandidates.current[fromId].push(signal.ice);
                    }
                }
            } catch (error) {
                console.error(`Failed to process WebRTC signal from ${fromId}`, error);
            }
        }
        let addMessage = (data, sender, socketIdSender) => {
            
            setMessages((prevMessages) => [
                ...prevMessages, {sender: sender, data: data}
            ]);

            if(socketIdSender !== socketIdRef.current){
                setNewMessages((prevMessages) => prevMessages + 1)
            }
        }
        let connectToSocketServer = () => {
            socketRef.current = io.connect(server_url, {secure: false})

            socketRef.current.on('signal', gotMessageFromServer)

            socketRef.current.on("connect", () => {

                socketRef.current.emit("join-call", window.location.href)

                socketIdRef.current = socketRef.current.id

                socketRef.current.on("chat-message", addMessage)

                socketRef.current.on("user-left", (id) => {
                    if (connections.current[id]) {
                        connections.current[id].close();
                        delete connections.current[id];
                    }
                    delete pendingIceCandidates.current[id];
                    setVideos((currentVideos) => {
                        const updatedVideos = currentVideos.filter((video) => video.socketId !== id);
                        videoRef.current = updatedVideos;
                        return updatedVideos;
                    });
                })

                socketRef.current.on("user-joined", (id, clients) => {
                    const peerIds = id === socketIdRef.current
                        ? clients.filter((clientId) => clientId !== socketIdRef.current)
                        : [id];

                    peerIds.forEach((peerId) => {
                        if (!connections.current[peerId]) {
                            const connection = new RTCPeerConnection(peerConfigConnections);
                            connections.current[peerId] = connection;

                            connection.onicecandidate = (event) => {
                                if (event.candidate) {
                                    socketRef.current.emit(
                                        "signal",
                                        peerId,
                                        JSON.stringify({ice: event.candidate})
                                    );
                                }
                            };

                            connection.ontrack = (event) => {
                                const stream = event.streams[0] || new MediaStream([event.track]);
                                setVideos((currentVideos) => {
                                    const videoExists = currentVideos.some(
                                        (video) => video.socketId === peerId
                                    );
                                    const updatedVideos = videoExists
                                        ? currentVideos.map((video) =>
                                            video.socketId === peerId ? {...video, stream} : video
                                        )
                                        : [...currentVideos, {
                                            socketId: peerId,
                                            stream,
                                            autoPlay: true,
                                            playsinline: true
                                        }];
                                    videoRef.current = updatedVideos;
                                    return updatedVideos;
                                });
                            };

                            if (!window.localStream || window.localStream.getTracks().length === 0) {
                                window.localStream = new MediaStream([black(), silence()]);
                            }
                            window.localStream.getTracks().forEach((track) => {
                                connection.addTrack(track, window.localStream);
                            });
                        }

                        if (id === socketIdRef.current) {
                            const connection = connections.current[peerId];
                            connection.createOffer()
                                .then((offer) => connection.setLocalDescription(offer))
                                .then(() => {
                                    socketRef.current.emit(
                                        "signal",
                                        peerId,
                                        JSON.stringify({sdp: connection.localDescription})
                                    );
                                })
                                .catch((error) => {
                                    console.error(`Failed to create offer for ${peerId}`, error);
                                });
                        }
                    });
                })
            })

        }

        useEffect(() => () => {
            Object.values(connections.current).forEach((connection) => connection.close());
            connections.current = {};
            if (socketRef.current) {
                socketRef.current.disconnect();
            }
        }, []);

        let getMedia = () => {
            setVideo(videoAvailable);
            setAudio(audioAvailable);
            connectToSocketServer();
            setAskForUsername(false);
        }
        let routeTo = useNavigate();

        let connect = () => {
            setAskForUsername(false);
            getMedia();
        }

        let handleVideo = () => {
            setVideo(!video);
        }
        let handleAudio = () => {
            setAudio(!audio);
        }
        let getDisplayMediaSuccess = async (stream) => {
            const previousStream = window.localStream;
            await replaceOutgoingTracks(stream, false);
            window.localStream = stream;
            localVideoRef.current.srcObject = stream;
            if (previousStream && previousStream !== stream) {
                const replacedKinds = new Set(stream.getTracks().map((track) => track.kind));
                previousStream.getTracks().forEach((track) => {
                    if (replacedKinds.has(track.kind)) {
                        track.stop();
                    }
                });
            }
            stream.getTracks().forEach(track => track.onended = () => {
                setScreen(false)                

                try{
                    let tracks = localVideoRef.current.srcObject.getTracks()
                    tracks.forEach(track => track.stop())
                }catch(e) { console.log(e)}

                let blackSilence = (...args) => new MediaStream([black(...args), silence()]);
                window.localStream = blackSilence();
                localVideoRef.current.srcObject = window.localStream;

                getUserMedia();
            })
        }
        let getDisplayMedia = () => {
            if(screen){
                if(navigator.mediaDevices.getDisplayMedia){
                    navigator.mediaDevices.getDisplayMedia({video: true, audio: true})
                    .then(getDisplayMediaSuccess)
                    .then((stream) => {})
                    .catch((e) => console.log(e))
                }
            }
        }
        useEffect(() => {
            if(screen !== undefined){
                getDisplayMedia();
            }
        }, [screen])
        let handleScreen = () => {
            setScreen(!screen);
        }
        let sendMessage = () => {
            socketRef.current.emit("chat-message", message, username);
            setMessage("");
        }
        let handleEndCall = () => {
            try{
                let tracks = localVideoRef.current.srcObject.getTracks();
                tracks.forEach(track => track.stop())
            }catch(e) {}

            routeTo("/home")
        }

        const participantCount = videos.length + 1;
        const gridColumns = Math.ceil(Math.sqrt(participantCount));
        const gridRows = Math.ceil(participantCount / gridColumns);
        const lastRowCount = participantCount - (gridRows - 1) * gridColumns;
        const getTileStyle = (index) => {
            const row = Math.floor(index / gridColumns);
            const column = index % gridColumns;
            const offset = row === gridRows - 1 ? gridColumns - lastRowCount : 0;

            return {
                '--tile-column': (column + offset) * 2 + 1,
                '--tile-row': row + 1
            };
        };

    return (              
        <div>
            {askForUsername === true? 
            <div className={styles.lobbyContainer}>
                <h1>Enter into Lobby</h1>
                <TextField id="outlined-basic" label="Enter your Username" value={username} onChange={e => setUsername(e.target.value)} variant="outlined" ></TextField>
                <Button variant="contained" onClick={getMedia}>Connect</Button>
                <div>
                    <video ref={localVideoRef} autoPlay muted></video>
                </div>                 
            </div> : 
            <div className={styles.meetVideoContainer}>
                {showModal ? <div className={styles.chatRoom}>
                    <div className={styles.chatContainer}>
                        <h1>Chat</h1>
                        <div className={styles.chattingDisplay}>

                            {messages.map((item, index) => {
                                return(
                                    <div className={styles.chatMessage} key={index}>
                                        <strong>{item.sender}</strong>
                                        <p>{item.data}</p>
                                    </div>
                                )
                            })}

                        </div>
                        <div className={styles.chattingArea}>
                            <TextField value={message} onChange={(e) => setMessage(e.target.value)} id="outlined-basic" label="Enter your Chat message" variant="outlined"></TextField>
                            <Button variant='contained' onClick={sendMessage}>Send</Button>
                        </div>
                        
                    </div>
                </div> : <></>}

                <div className={styles.buttonContainers}>
                    <IconButton onClick={handleVideo} style={{color: "white"}}>
                        {(video === true) ? <VideocamIcon/> : <VideocamOffIcon/>}
                    </IconButton>
                    <IconButton onClick={handleEndCall} style={{color: "red"}}>
                        <CallEndIcon/>
                    </IconButton>
                    <IconButton onClick={handleAudio} style={{color: "white"}}>
                        {(audio === true) ? <MicIcon/> : <MicOffIcon/>}
                    </IconButton>
                    {screenAvailable === true ? 
                    <IconButton onClick={handleScreen} style={{color: "white"}}>
                        {screen === true ? <ScreenShareIcon/> : <StopScreenShareIcon/>}
                    </IconButton> : <></>}
                    <Badge badgeContent={newMessages} max={999} color='secondary'>
                        <IconButton onClick={() => setModal(!showModal)} style={{color: "white"}}>
                            <ChatIcon/>
                        </IconButton>
                    </Badge>
                </div>
                <div
                    className={`${styles.conferenceView} ${showModal ? styles.conferenceViewWithChat : ''}`}
                    style={{ '--grid-column-count': gridColumns * 2 }}
                >
                    <div className={styles.videoTile} style={getTileStyle(0)}>
                        <video ref={localVideoRef} autoPlay muted playsInline />
                    </div>
                    {videos.map((video, index) => (
                        <div
                            className={styles.videoTile}
                            key={video.socketId}
                            style={getTileStyle(index + 1)}
                        >
                            <video
                                data-socket={video.socketId}
                                ref={(ref) => {
                                    if (ref && video.stream) {
                                        ref.srcObject = video.stream;
                                    }
                                }}
                                autoPlay
                                playsInline
                            />
                        </div>
                    ))}
                </div>
            </div>

}
        </div>
  )
}
