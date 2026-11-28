import React, { useContext, useState } from 'react'
import withAuth from "../utils/withAuth";
import {useNavigate} from 'react-router-dom'
import { AuthContext } from "../contexts/AuthContext";
import "../App.css";
import { Button, IconButton, TextField } from '@mui/material'
import { alpha } from '@mui/material/styles'
import RestoreIcon from '@mui/icons-material/Restore'
import HomeIcon from '@mui/icons-material/Home'

function HomeComponent() {

    let navigate= useNavigate();
    const [meetingCode, setMeetingCode] = useState("");

    const {addToUserHistory} = useContext(AuthContext);
    let handleJoinVideoCall = async() => {
        await addToUserHistory(meetingCode)
        navigate(`/${meetingCode}`)
    }

  return (
    <><div className="navBar">
        <div style={{display: "flex", alignItems: "center"}}>
            <h1>Knect</h1>
        </div>
        <div style={{display: "flex", alignItems: "center"}}>
            <IconButton onClick={() => {navigate("/")}}>
                <HomeIcon />
            </IconButton >
            <IconButton onClick={() =>{navigate("/history")}} >
                <RestoreIcon/><h5>History</h5>
            </IconButton>
            
            <Button
                onClick={() => { localStorage.removeItem("token"); navigate("/auth") }}
                sx={(theme) => ({
                    fontSize: '1.1rem',
                    fontWeight: 700,
                    '&:hover': {
                        backgroundColor: alpha(theme.palette.primary.main, 0.12)
                    }
                })}
            >
                Logout
            </Button>
        </div>
    </div>

    <div className="meetContainer">
        <div className="leftPanel">
            <div>
                <h2>Now do Quality calls and all meetings smoothly..</h2><br></br>
                <div style={{display: "flex", gap: "10px"}}>
                    <TextField onChange={e => setMeetingCode(e.target.value)} id="outlined-basic" label="Enter Meeting Code" variant="outlined"></TextField>
                    <Button onClick={handleJoinVideoCall} variant="contained">Join meeting</Button>
                </div>
            </div>
        </div>

        <div className="rightPanel">
            <img src='/logo3.png' alt='Knect logo'/>
        </div>
    </div>
    
    </>
  )
}
export default withAuth(HomeComponent)