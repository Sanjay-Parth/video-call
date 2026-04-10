const createUserBtn = document.getElementById("create-user");
const usernameInput = document.getElementById("username");
const allusersHtml = document.getElementById("allusers");
const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const endCallBtn = document.getElementById("end-call-btn");

const socket = io();

let localStream = null;
let peerConnection = null;
let currentCaller = null;

// 🔹 STUN config
const configuration = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

// 🔹 Create Peer Connection
const createPeerConnection = () => {
    if (peerConnection) return peerConnection;

    peerConnection = new RTCPeerConnection(configuration);

    // Add local tracks
    localStream?.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStream);
    });

    // Receive remote stream
    peerConnection.ontrack = (event) => {
        remoteVideo.srcObject = event.streams[0];
    };

    // ICE candidate
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit("icecandidate", event.candidate);
        }
    };

    peerConnection.onconnectionstatechange = () => {
        console.log("Connection State:", peerConnection.connectionState);
    };

    return peerConnection;
};

// 🔹 Reset connection
const resetConnection = () => {
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }

    remoteVideo.srcObject = null;
    currentCaller = null;
    endCallBtn.style.display = "none";
};

// 🔹 Create user
createUserBtn.addEventListener("click", () => {
    const username = usernameInput.value.trim();

    if (!username) return alert("Enter username");

    socket.emit("join-user", username);
    document.querySelector(".username-input").style.display = "none";
});

// 🔹 End call
endCallBtn.addEventListener("click", () => {
    if (currentCaller) {
        socket.emit("call-ended", currentCaller);
    }
    resetConnection();
});

// 🔹 Render users
const renderUsers = (users) => {
    allusersHtml.innerHTML = "";

    Object.keys(users).forEach(user => {
        const li = document.createElement("li");
        li.textContent = `${user} ${user === usernameInput.value ? "(You)" : ""}`;

        if (user !== usernameInput.value) {
            const btn = document.createElement("button");
            btn.className = "call-btn";
            btn.innerHTML = "📞";

            btn.onclick = () => startCall(user);
            li.appendChild(btn);
        }

        allusersHtml.appendChild(li);
    });
};

// 🔹 Start Call
const startCall = async (user) => {
    try {
        const pc = createPeerConnection();

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit("offer", {
            from: usernameInput.value,
            to: user,
            offer: pc.localDescription
        });

        currentCaller = [usernameInput.value, user];

    } catch (err) {
        console.error("Start Call Error:", err);
    }
};

// 🔹 Socket Events
socket.on("joined", (users) => {
    renderUsers(users);
});

socket.on("offer", async ({ from, to, offer }) => {
    try {
        const pc = createPeerConnection();

        await pc.setRemoteDescription(offer);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit("answer", { from, to, answer });

        currentCaller = [from, to];
    } catch (err) {
        console.error("Offer Error:", err);
    }
});

socket.on("answer", async ({ answer }) => {
    try {
        const pc = createPeerConnection();

        await pc.setRemoteDescription(answer);

        endCallBtn.style.display = "block";
    } catch (err) {
        console.error("Answer Error:", err);
    }
});

socket.on("icecandidate", async (candidate) => {
    try {
        const pc = createPeerConnection();
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
        console.error("ICE Error:", err);
    }
});

socket.on("call-ended", () => {
    resetConnection();
});

// 🔹 Init Video
const startMyVideo = async () => {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true
        });

        localVideo.srcObject = localStream;

    } catch (err) {
        alert("Camera/Mic permission denied");
        console.error(err);
    }
};

startMyVideo();